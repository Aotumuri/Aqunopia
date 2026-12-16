import { divisions as segments } from './bedforms.ts'
import { lag } from '../world/lag.ts'
import type { Batches,Instance } from './batches.ts'
import { dist2, smooth, vec, type Vec } from '../core/math.ts'
import { STRIDE } from '../geometry/mesh.ts'
import { STEP } from '../world/ground.ts'
import type { Bed } from '../world/ocean.ts'
import { terrain } from '../world/terrain.ts'
import type { Renderer } from './renderer.ts'
import type { BufferMesh } from './gl.ts'

const edge=4
const cells=edge/STEP
const n=cells*segments

// Refine only the original triangles, including their colour, exposure
// and sediment fields. Sampling the continuous bed again inside a face
// would leave gaps between the visible profile and the surveyed ground.
export function bedding(base:ReturnType<typeof terrain>) {
  const vertices=new Float32Array((n+1)**2*STRIDE)
  const indices=new Uint32Array(6*n*n)
  const data=base.vertices
  let cursor=0
  for(let j=0;j<=n;j++) for(let i=0;i<=n;i++) {
    const a=Math.min(cells-1,Math.floor(i/segments))
    const b=Math.min(cells-1,Math.floor(j/segments))
    const u=i/segments-a,v=j/segments-b
    const start=(b*(cells+1)+a)*STRIDE
    const mid=start+(u>=v?1:cells+1)*STRIDE
    const end=start+(cells+2)*STRIDE
    const wx=1-Math.max(u,v),wy=Math.abs(u-v),wz=Math.min(u,v)
    const k=j*(n+1)+i,t=k*STRIDE
    for(let l=0;l<STRIDE;l++) vertices[t+l]=wx*data[start+l]+wy*data[mid+l]+wz*data[end+l]
    vertices[t+12]=1
    if(i===n || j===n) continue
    indices[cursor++]=k
    indices[cursor++]=k+n+1
    indices[cursor++]=k+n+2
    indices[cursor++]=k
    indices[cursor++]=k+n+2
    indices[cursor++]=k+1
  }
  return {vertices,indices,hi:base.hi+.04,lo:base.lo,castShadow:false}
}

interface Patch {
  items?:Instance[]
  mesh?:BufferMesh
  base:ReturnType<typeof terrain>
  origin:Vec
  center:Vec
  radius:number
}

// Displacement fades out before four metres in surfaceVS. Tiles enter
// at zero weight and adjacent tiles share exact positions and fields.
export class Bedforms {
  readonly patches=new Map<string,Patch>()
  lookups=0
  tiles=0
  totalMs=0
  peakMs=0

  private record(start:number) {
    const ms=performance.now()-start
    this.totalMs+=ms
    this.peakMs=Math.max(this.peakMs,ms)
  }

  draw(r:Renderer,seed:number,bed:Bed,groups?:Batches,excluded?:(p:Vec)=>boolean) {
    const {x,z}=r.eye
    const i=Math.floor(x/edge),j=Math.floor(z/edge)
    for(const [id,a] of this.patches) {
      if(Math.abs(a.origin.x/edge-i)<=1 && Math.abs(a.origin.z/edge-j)<=1) continue
      a.mesh?.dispose()
      this.patches.delete(id)
    }
    for(let a=i-1;a<=i+1;a++) for(let b=j-1;b<=j+1;b++) {
      const key=a+','+b
      let patch=this.patches.get(key)
      if(!patch) {
        const start=performance.now()
        const data=terrain(seed,bed,a,b,0,edge)
        const center=vec((a+.5)*edge,(data.lo+data.hi)/2,(b+.5)*edge)
        const radius=Math.hypot(.71*edge,(data.hi-data.lo)*.5+.04)
        patch={origin:vec(a*edge,0,b*edge),center,radius,base:data}
        this.patches.set(key,patch)
        this.lookups++
        this.record(start)
      }
      const {origin,center,radius,base}=patch
      const dx=Math.max(0,Math.abs(x-center.x)-edge*.5)
      const dz=Math.max(0,Math.abs(z-center.z)-edge*.5)
      const dy=Math.max(0,base.lo-r.eye.y,r.eye.y-base.hi-.04)
      if(dx*dx+dy*dy+dz*dz>16 || !r.visible(center,radius)) continue
      if(!patch.mesh) {
        const start=performance.now()
        patch.mesh=r.mesh(bedding(base))
        this.tiles++
        this.record(start)
      }
      r.draw(patch.mesh,origin,center,radius)
      if(groups) {
        if(!patch.items) {
          const start=performance.now()
          patch.items=lag(seed,base,a,b,edge,excluded)
          this.record(start)
        }
        for(const item of patch.items){
          const d=dist2(item.p,r.eye)
          if(d<15.71) groups.add(item,1.-smooth(6.76,15.71,d),item.size*.831)
        }
      }
    }
  }

  dispose(){
    for(const {mesh} of this.patches.values()) mesh?.dispose()
    this.patches.clear()
  }
}
