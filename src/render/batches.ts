import { nearFace } from '../world/outcrops.ts'
import { coatings, heightLimit } from '../geometry/reefstone.ts'
import { dist2, type Vec } from '../core/math.ts'
import type { Geometry } from '../geometry/mesh.ts'
import type { BufferMesh } from './gl.ts'
import type { Renderer } from './renderer.ts'

export type ModelFactory = (detail: number) => Geometry
export interface Instance {
  model: string
  p: Vec
  size: number
  yaw: number
  pitch: number
  phase: number
  tone: number
  bank?: number
  thrust?: number
  castShadow?: boolean
}

interface Group {
  buffer: BufferMesh
  data: Float32Array
  count: number
  casters: number
  used: number
}

// One submission per visible asset and tessellation level. Buffers grow geometrically.
// Keep common assets hot during turns and release regional ones after leaving.
export class Batches {
  r: Renderer
  groups = new Map<string, Group>()
  factories: Record<string,ModelFactory>
  frame = 0
  instances = 0

  constructor(r: Renderer, factories: Record<string,ModelFactory>) {
    this.r = r
    this.factories = factories
  }

  // True only for a color submission. Shadow-only work cannot be observed.
  add(item: Instance, scale = 1, visibleSize = item.size): boolean {
    const {r} = this
    const {p,size,model} = item
    const distanceSq = dist2(p,r.eye)
    const cast=item.castShadow!==false && r.casts(p,visibleSize*1.45)
    const inView=r.visible(p,visibleSize*1.45)
    if (distanceSq > (r.reach+visibleSize)**2 || (!cast && !inView)) return false
    const ratio = distanceSq/(visibleSize*visibleSize)
    if (ratio > 64000) return false
    const footprint = this.r.canvas.height / (2 * this.r.sy)
    const pixels = footprint / Math.sqrt(Math.max(ratio,.01))
    if (pixels*scale<1.35) return false
    // A blade is only about 1% of the shoot length. Tessellate the
    // cross section once a width can occupy several pixels.
    const blades=model==='eelgrass'||model==='ribbon'
    const scroll=model.endsWith('Scroll') || model.endsWith('Plate')
    const ledge=model==='crest'||model==='lip'||model==='knoll'
    const coating=Object.hasOwn(coatings,model)?coatings[model as keyof typeof coatings]:0
    const rise=coating?r.assets.crust.rise():1
    if(!rise) return false
    const crag=model==='boulder' || model==='pillar'
    const near=crag?nearFace:coating?219:blades?213:scroll?197:ledge?171:82
    const middle=crag?42:coating?61:blades?47:scroll?48:ledge?37:25
    const lod = !inView ? 2 : pixels>near ? 0 : pixels>middle ? 1 : 2
    const id = model+lod
    let group = this.groups.get(id)
    if (!group) {
      const source=coating?r.assets.crust.geometry(coating+lod):this.factories[model](lod)
      if(!source) return false
      const buffer = r.mesh(source,true)
      group = { buffer, data:new Float32Array(8*16), count:0, casters:0, used:0 }
      this.groups.set(id,group)
    }
    if (group.count*8 >= group.data.length) {
      const bigger = new Float32Array(group.data.length*2)
      bigger.set(group.data)
      group.data = bigger
    }
    const a = group.data, k = (cast ? group.casters++ : group.count)*8
    if(k!==group.count*8) a.copyWithin(group.count*8,k,k+8)
    a[k] = p.x-r.eye.x
    a[k+1] = p.y-r.eye.y-(1-rise)*size*scale*heightLimit
    a[k+2] = p.z-r.eye.z
    a[k+3] = size*scale
    a[k+4] = item.yaw
    a[k+5] = item.pitch
    a[k+6] = item.phase
    // The paired-fin school keeps signed bank in the fractional part.
    // A bank is clamped to ±.49 radians throughout the steering model.
    a[k+7]=item.thrust===undefined ? item.bank??item.tone :
      Math.round(128*item.thrust)+(item.bank??0)
    group.count++
    group.used = this.frame
    return inView
  }

  flush() {
    this.instances = 0
    for (const [id,g] of this.groups) {
      if (this.frame-g.used>600) {
        g.buffer.dispose()
        this.groups.delete(id)
        continue
      }
      this.r.batch(g.buffer,g.data,g.count,g.casters)
      this.instances += g.count
      g.count = g.casters = 0
    }
    this.frame++
  }

  dispose() {
    for(const g of this.groups.values()) g.buffer.dispose()
    this.groups.clear()
  }
}
