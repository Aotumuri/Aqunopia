import { exposures, shelfReach } from '../world/crust.ts'
import { dist2, smooth, vec, type Vec } from '../core/math.ts'
import { extent, panel, pavement, stoneReach, type Panel } from '../world/pavement.ts'
import { TILE, type Bed } from '../world/ocean.ts'
import type { Batches,Instance } from './batches.ts'
import type { Renderer } from './renderer.ts'

interface Patch {
  plate:Panel
  lod:number
  warm?:boolean
  center:Vec
  radius:number
  stones:Instance[]
}

type Floors=ReadonlyMap<string,{floor?:Float32Array}>
const span=16/extent
const far=16**2,middle=8**2,close=4**2

function nearby(dx:number,dz:number) {
  // Reject a panel only if no point inside the entire eye cell
  // can reach it. The cell itself can stay cached until we leave.
  const x=Math.max(0,Math.abs(dx)-1),z=Math.max(0,Math.abs(dz)-1)
  return x*x+z*z<span*span
}

// Only the immediate bed needs separate silhouettes. Fade the smallest
// grains first, inside the footprint of the resident patches.
export class Shingle {
  readonly patches=new Map<string,Patch>()
  private x=Infinity
  private z=Infinity
  tiles=0
  panelsMs=0
  totalMs=0
  peakMs=0

  clear() {
    this.x=this.z=Infinity
    this.patches.clear()
  }

  private update(x:number,z:number,tiles:Floors) {
    const start=performance.now()
    this.x=x
    this.z=z
    for(const [key,{center}] of this.patches)
      if(!nearby(center.x/extent-x-.5,center.z/extent-z-.5))
        this.patches.delete(key)

    for(let i=x-span;i<=x+span;i++) for(let j=z-span;j<=z+span;j++) {
      if(!nearby(i-x,j-z)) continue
      const u=(i+.5)*extent,v=(j+.5)*extent
      const key=i+','+j
      if(this.patches.has(key)) continue
      const vertices=tiles.get(Math.floor(u/TILE)+','+Math.floor(v/TILE))?.floor
      // On the first draw a neighbouring tile can still be in flight.
      if(!vertices) {
        this.x=Infinity
        continue
      }
      const plate=panel(vertices,i,j)
      const center=vec(u,(plate.low+plate.high)*.5,v)
      const radius=Math.hypot(.71*extent,(plate.high-plate.low)*.5)+.39
      this.patches.set(key,{center,radius,plate,stones:[],lod:3})
    }
    this.panelsMs+=performance.now()-start
  }

  draw(r:Renderer,seed:number,tiles:Floors,groups:Batches,fine:boolean,excluded?:(p:Vec)=>boolean,bed?:Bed) {
    const {eye}=r
    const reach=bed?shelfReach:stoneReach
    // Allow for a buried origin, and the shear at the steepest site.
    const drop=bed ? .15 : 0
    const span=bed ? .9 : .76
    const x=Math.floor(eye.x/extent),z=Math.floor(eye.z/extent)
    if(this.x!==x || this.z!==z) this.update(x,z,tiles)
    for(const patch of this.patches.values()) {
      const dx=Math.max(0,Math.abs(eye.x-patch.center.x)-extent*.5)
      const dz=Math.max(0,Math.abs(eye.z-patch.center.z)-extent*.5)
      const {low,high}=patch.plate
      const dy=Math.max(0,low-eye.y-drop,eye.y-high)
      const d=dx*dx+dy*dy+dz*dz
      if(d>=far || !r.visible(patch.center,patch.radius+(bed ? .78 : 0))) continue
      const tier=!fine || d>=middle?2:d>=close?1:0
      if(patch.lod!==tier || patch.warm!==!!bed) {
        const start=performance.now()
        patch.warm=!!bed
        patch.stones=bed?exposures(seed,patch.plate,tier,bed,excluded):pavement(seed,patch.plate,tier,excluded)
        patch.lod=tier
        const ms=performance.now()-start
        this.tiles++
        this.totalMs+=ms
        this.peakMs=Math.max(ms,this.peakMs)
      }
      for(const item of patch.stones) {
        const d=dist2(eye,item.p)
        const limit=reach(item.size)**2
        if(d<limit) groups.add(item,1.-smooth(.46*limit,limit,d),span*item.size)
      }
    }
  }
}
