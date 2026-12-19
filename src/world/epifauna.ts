import { clamp, dist2, dot, lerp, madd, smooth, sub, TAU, unit, UP, vec, type Color, type Vec } from '../core/math.ts'
import { random } from '../core/random.ts'
import type { Batches, Instance } from '../render/batches.ts'
import type { Plant, PlantFilter } from './garden.ts'
import { nearFace } from './outcrops.ts'
import { cragFace } from './limestone.ts'
import type { Bed } from './ocean.ts'
import { beam, type Solid } from './solids.ts'
import { hidden, type Screens } from './umbra.ts'

// Stations on the old encrusted stratum. Most lack a settlement at low
// exposure. A scar may hold a small group of polyps between two vases.
const stations=[
  [.3583,.7531,.91,2],[.7639,.5329,.684,2],[.5532,.5381,.83,3],
  [.8862,.5697,.918,0],[.6991,.7103,.789,3],[.0557,.7087,.959,2],
  [.8207,.7151,.908,0],[.178,.6925,.819,0],[.9611,.6593,.869,2],
]
const tufts=[
  [.0253,.5285],[.1568,.7373],[.2874,.7385],[.4333,.7593],[.5836,.6698],
  [.345,.756],[.369,.763],[.042,.714],[.713,.704],[.805,.721],[.188,.687],
]
const pigment:Color[]=[
  [1.58,.605,.407],[1.19,.603,.793],[.811,.916,1.196],[1.39,1.12,.608],
]
export type Vase={p:Vec,center:Vec,yaw:number,pitch:number,size:number,color:Color}
export type Epifauna={vases:Vase[],hydroids:Instance[]}

export function bearsGrowth(a:Plant) {
  return a.model==='boulder' && a.p.y<=-35 && a.p.y> -61 && a.size>=.85
}

export function encrust(rock:Plant,floor:Bed,exclude:PlantFilter|undefined,solids:Solid[]) {
  const {size:width,yaw,phase}=rock
  const c=Math.cos(yaw),s=Math.sin(yaw)
  const turn=(v:Vec)=>vec(c*v.x+s*v.z,v.y,c*v.z-s*v.x)
  const rng=random(Math.floor(phase*1e7))
  const vases:Vase[]=[],hydroids:Instance[]=[]
  const adult=smooth(.72,4.7,width)
  function mount(u:number,v:number,t:number,jitter:number,rake:number) {
    const face=cragFace(u+(t-.5)*.013,v+(jitter-.5)*.018)
    if(face.n.y<-.19 || dot(face.p,face.n)<.24) return
    const p=madd(rock.p,turn(face.p),width)
    if(exclude?.(p) || p.y<floor(p.x,p.z)+.047) return
    const d=unit(lerp(turn(face.n),UP,.117+.262*rake))
    return {p,d,yaw:Math.atan2(d.x,d.z),pitch:Math.acos(clamp(d.y,-1,1))}
  }
  for(const [u,v,age,tone] of stations) {
    const t=rng(),jitter=rng(),rake=rng(),chance=rng(),grain=rng(),shade=rng()
    if(chance>.29+.472*adult) continue
    const seat=mount(u,v,t,jitter,rake)
    if(!seat) continue
    const size=Math.min(1.763,width*.32)*age*(.578+.507*grain)
    const {p,d,yaw,pitch}=seat
    const center=madd(p,d,.152*size)
    if(center.y<floor(center.x,center.z)+.131*size || exclude?.(center)) continue
    const [red,green,blue]=pigment[tone],gain=rock.tone*(.84+.284*shade)
    const color:Color=[red*gain,green*gain*(1.062-.143*t),blue*gain*(.953+.14*jitter)]
    vases.push({p,center,yaw,pitch,size,color})
    solids.push(beam(madd(p,d,.04*size),madd(p,d,.235*size),.154*size))
  }
  for(const [u,v] of tufts) {
    const t=rng(),jitter=rng(),rake=rng(),chance=rng(),age=rng(),phase=rng()*TAU
    if(chance>.24+.548*adult) continue
    const seat=mount(u,v,t,jitter,rake)
    if(!seat) continue
    const {p,yaw,pitch}=seat,size=(.563+.796*age)*Math.min(1,width*.55)
    if(vases.some(a=>dist2(p,a.p)<(.115*a.size+.047*size)**2)) continue
    hydroids.push({p,yaw,pitch,size,phase,tone:.82+.24*jitter,model:'hydroids'})
  }
  return {vases,hydroids}
}

// Only the near limestone grid fits the contact exactly. Retire the
// smallest creatures before its first tessellation change or distance fade.
export function fringeGrowth(batches:Batches,rock:Plant,life:Epifauna,d2:number,coverage:number,
  cones:Screens,seen:Vase[]) {
  const r=batches.r
  const focal=r.canvas.height/(2*r.sy)
  const width=focal*rock.size/Math.sqrt(Math.max(.01,d2))
  const attached=smooth(nearFace,nearFace+36,width)*(1-smooth(.51,.64,coverage))
  if(!attached) return
  for(const a of life.vases) {
    const radius=.226*a.size
    if(!r.visible(a.center,radius)) continue
    const distance=dist2(r.eye,a.center)
    const pixels=radius*2*focal/Math.sqrt(Math.max(.01,distance))
    if(pixels<=10) continue
    const blocked=hidden(cones,a.center,radius)
    if(blocked && !r.casts(a.center,radius)) continue
    const size=a.size*attached*smooth(10,21,pixels)
    const tier=blocked || pixels<=66?2:pixels<=197?1:0
    const cut=tier===0?smooth(197,242,pixels):tier===1?smooth(66,94,pixels):0
    const drawn=r.assets.vase(4240+tier,cut===1?0:cut,sub(a.p,r.eye),a.yaw,size,a.color,a.pitch,blocked)
    if(drawn && !blocked && distance<144 && size>.8*a.size) seen.push(a)
  }
  for(const a of life.hydroids) {
    const distance=dist2(a.p,r.eye),radius=.172*a.size
    if(distance>12*12 || !r.visible(a.p,radius)) continue
    const pixels=radius*focal/Math.sqrt(Math.max(.01,distance))
    if(pixels<=14) continue
    batches.add(a,attached*smooth(14,26,pixels),radius)
  }
}
