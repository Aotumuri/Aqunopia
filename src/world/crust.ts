import { cell, noise, random } from '../core/random.ts'
import { smooth, TAU, vec, type Vec } from '../core/math.ts'
import { heightLimit, spreadLimit } from '../geometry/reefstone.ts'
import { STRIDE } from '../geometry/mesh.ts'
import type { Instance } from '../render/batches.ts'
import { overhang } from './attachment.ts'
import { STEP } from './ground.ts'
import { seat } from './lag.ts'
import { TILE, type Bed } from './ocean.ts'
import { extent, type Panel } from './pavement.ts'

const side=extent/STEP,columns=TILE/STEP+1

// A smaller neighbour must be out of sight before its patch drops it.
export function shelfReach(size:number) {
  return Math.min(size>.25?15.98:size>.11?7.98:3.98,3.11+21.5*size)
}

// Broken exposures share a long direction. The field may cover several
// colonies or become so thin that only a single lip reaches the light.
// Keep the same main shelf when its smaller neighbours cease to show.
export function exposures(seed:number,base:Panel,lod:number,bed:Bed,excluded?:(p:Vec)=>boolean) {
  const surfaces:Instance[]=[]
  if(base.high<=-44) return surfaces
  for(let b=0;b<side;b++) for(let a=0;a<side;a++) {
    const k=(base.offset+a+b*columns)*STRIDE+8,v=base.vertices
    const bank=.5*(v[k]+v[k+STRIDE*(columns+1)])
    if(bank<=.286) continue
    const x=base.x+a*STEP,z=base.z+b*STEP
    const edge=noise(seed+744,x,z,1.35)
    const outcrop=noise(seed+745,x,z,.593)
    const cover=smooth(.334,.941,bank+.428*edge+.317*outcrop)
    const rnd=random(cell(seed,x/STEP,z/STEP,942))
    if(rnd()>1.094*cover) continue
    const strength=.524+.47*cover
    const axis=noise(seed+746,x,z,4.28)*3.41
    const left=STEP*rnd(),right=STEP*rnd()
    const n=cover>.89 && edge+.626*outcrop>.229?2:1
    const count=lod===2?n:lod===1?n+3:n+5
    for(let i=0;i<count;i++) {
      const length=i ? .318*rnd() : 0
      const turn=TAU*rnd()
      const u=left+length*Math.cos(turn),w=right+length*Math.sin(turn)
      const t=rnd(),type=rnd(),tone=.866+.379*rnd()+.157*edge
      const weather=.021+.096*rnd()**2
      const size=strength*(i<n ? .261+.506*t : i<n+3 ? .101+.149*t : .041+.069*t)
      const phase=axis+1.671*(rnd()-.5)+(rnd()<.5?Math.PI:0)
      if(u<0 || w<0 || u>=STEP || w>=STEP) continue
      const s=a*STEP+u,q=b*STEP+w
      const site=seat(base,base.u+s,base.w+q,TILE)
      if(site.bank<.417 || site.y>-.61 || site.pitch>.94) continue
      // A vertical shear leaves the footprint and maximum rise unchanged.
      const {dx,dz}=site
      const rise=overhang(base,bed,s,q,site.y,dx,dz,(spreadLimit+.001)*size)
      const wear=weather+.157*(1-smooth(.458,.741,site.bank))
      // The shipped geometry omits only faces below the local datum.
      // Sink that entire plane into the old mesh, including at seams.
      const sink=Math.max(wear*size,rise+.001,rise+heightLimit*size-.198)
      if(sink>.191*size) continue
      const p=vec(base.x+s,site.y-sink,base.z+q)
      if(excluded?.(p)) continue
      const model=type<.276+.133*outcrop?'knob':type<.58?'scarp':type<.76?'breakage':'foldshelf'
      surfaces.push({model,p,size,yaw:dx,pitch:dz,phase,tone,castShadow:size>.492})
    }
  }
  return surfaces
}
