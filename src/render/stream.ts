import type { Batches } from './batches.ts'
import { Shingle } from './shingle.ts'
import { Bedforms } from './bedding.ts'
import { dot, sub, vec, type Vec } from '../core/math.ts'
import { TILE, type Bed } from '../world/ocean.ts'
import { generate, type TileRequest, type Result } from '../world/baker.ts'
import type { Renderer } from './renderer.ts'
import type { BufferMesh } from './gl.ts'

declare const WORKER_CODE: string

interface Entry {
  mesh: BufferMesh
  floor?: Float32Array
  ice?: BufferMesh
  surface?:boolean
  lod: number
  pos: Vec
  mid: Vec
  radius: number
  halfHeight: number
}

type Task = TileRequest & { priority: number }

export function tilePlan(eye: Vec,forward: Vec,reach: number) {
  const plan: Task[] = []
  const a = Math.floor(eye.x/TILE), b = Math.floor(eye.z/TILE)
  const n = Math.ceil((reach+TILE)/TILE)
  for (let x=a-n; x<=a+n; x++) for (let z=b-n; z<=b+n; z++) {
    const center = vec((x+.5)*TILE,eye.y,(z+.5)*TILE)
    const delta = sub(center,eye), d = Math.hypot(delta.x,delta.z)
    if (d > reach+TILE) continue
    const facing = dot(forward,delta)
    const priority = d - facing*.36
    const lod = d<48 ? 0 : d<79 ? 1 : d<123 ? 2 : 3
    plan.push({ x,z,key:x+','+z,lod,priority,surface:lod<3 && eye.y> -117 })
  }
  return plan.sort((a,b) => a.priority-b.priority)
}

export class TerrainStream {
  entries = new Map<string,Entry>()
  readonly bedforms=new Bedforms()
  readonly shingle=new Shingle()
  seed: number
  bed: Bed
  private excluded?:(p:Vec)=>boolean
  r: Renderer
  worker?: Worker
  desired = new Map<string,Task>()
  queue: Task[] = []
  inFlight = new Set<string>()
  ready: Result[] = []
  mark = vec(Infinity,Infinity,Infinity)
  heading = vec()
  range = 0
  generated = 0
  generationMs = 0
  worstJobMs = 0

  constructor(r: Renderer, seed: number, bed: Bed, excluded?:(p:Vec)=>boolean) {
    this.excluded=excluded
    this.r = r
    this.seed = seed
    this.bed = bed
    if (typeof WORKER_CODE === 'string' && typeof Worker !== 'undefined') {
      const url = URL.createObjectURL(new Blob([WORKER_CODE],{type:'text/javascript'}))
      try {
        this.worker = new Worker(url)
        this.worker.onmessage = (e: MessageEvent<Result>) => this.ready.push(e.data)
        this.worker.onerror = () => {
          this.worker?.terminate()
          this.worker = undefined
          this.inFlight.clear()
          this.range = 0
        }
        this.worker.postMessage(seed)
      } catch { this.worker = undefined }
      finally { URL.revokeObjectURL(url) }
    }
  }

  private accept(job: Result) {
    const { data, key, lod, x, z, ms } = job
    this.generated++
    this.generationMs += ms
    this.worstJobMs = Math.max(ms,this.worstJobMs)
    const want = this.desired.get(key)
    if (!want) return
    const prior=this.entries.get(key)
    prior?.mesh.dispose()
    prior?.ice?.dispose()
    const h = (data.hi-data.lo)*.5
    this.entries.set(key,{
      floor:lod===0?data.vertices:undefined,
      mesh:this.r.mesh(data),lod,ice:job.ice?this.r.mesh(job.ice):undefined,surface:job.surface,pos:vec(x*TILE,0,z*TILE),
      mid:vec((x+.5)*TILE,data.lo+h,(z+.5)*TILE),
      radius:Math.hypot(.71*TILE,h)+1, halfHeight:h+1+2*(1<<lod),
    })
    if (want.lod !== lod || want.surface!==job.surface) this.queue.unshift(want)
  }

  private plan() {
    const { eye,forward,reach } = this.r
    this.mark = {...eye}
    this.heading = forward
    this.range = reach
    const tasks = tilePlan(eye,forward,reach)
    this.desired = new Map(tasks.map(job => [job.key,job]))
    for (const [id,entry] of this.entries) if (!this.desired.has(id)) {
      entry.mesh.dispose()
      entry.ice?.dispose()
      this.entries.delete(id)
    }
    this.queue = tasks.filter(({key,lod,surface}) => {
      const entry=this.entries.get(key)
      return (entry?.lod!==lod || entry.surface!==surface) && !this.inFlight.has(key)
    })
    // Only synchronous bootstrap on a cold start. Prioritize the first field of view.
    if (!this.entries.size) {
      const first = this.queue.splice(0,7)
      for (const job of first) this.accept(generate(this.seed,this.bed,job))
    }
  }

  draw(detail?:Batches,stones?:Batches,fine=false,warm=false) {
    const { eye,forward,reach } = this.r
    if (Math.hypot(eye.x-this.mark.x,eye.z-this.mark.z)>5 ||
        (this.mark.y> -117)!==(eye.y> -117) || this.range !== reach || dot(this.heading,forward)<.74) this.plan()
    for (let n=0; n<6 && this.ready.length; n++) {
      const result = this.ready.shift()!
      this.inFlight.delete(result.key)
      this.accept(result)
    }
    if (this.worker) {
      while (this.inFlight.size<8 && this.queue.length) {
        const job = this.queue.shift()!
        this.inFlight.add(job.key)
        this.worker.postMessage(job)
      }
    } else {
      const deadline = performance.now()+2.8
      while (this.queue.length && performance.now()<deadline)
        this.accept(generate(this.seed,this.bed,this.queue.shift()!))
    }
    if(detail) this.bedforms.draw(this.r,this.seed,this.bed,detail,this.excluded)
    else if(this.bedforms.patches.size) this.bedforms.dispose()
    if(stones) this.shingle.draw(this.r,this.seed,this.entries,stones,fine,this.excluded,warm?this.bed:undefined)
    else if(this.shingle.patches.size) this.shingle.clear()
    // Tighten the forward bound for tiles immediately behind the camera.
    // Their horizontal bounding circles overlap at the four-tile junction.
    const horizontal = TILE*.5*(Math.abs(forward.x)+Math.abs(forward.z))
    for (const e of this.entries.values()) {
      if(e.ice) this.r.floe(e.ice,e.pos)
      const toward = dot(sub(e.mid,eye),forward)
      const facing=toward + horizontal + e.halfHeight*Math.abs(forward.y)>=.052
      if ((facing && this.r.visible(e.mid,e.radius)) || this.r.casts(e.mid,e.radius))
        this.r.draw(e.mesh,e.pos,e.mid,e.radius)
    }
  }

  dispose() {
    this.bedforms.dispose()
    this.shingle.clear()
    this.worker?.terminate()
    for (const entry of this.entries.values()) {
      entry.ice?.dispose()
      entry.mesh.dispose()
    }
    this.entries.clear()
    this.ready.length = this.queue.length = 0
    this.inFlight.clear()
    this.desired.clear()
  }
}
