import { offset, smooth, sub } from '../core/math.ts'
import { noise } from '../core/random.ts'
import { current } from './ocean.ts'
import type { Renderer } from '../render/renderer.ts'
import type { Plant } from './garden.ts'
import { envelope } from './envelope.ts'
import { vents } from './vents.ts'

export function spring(phase:number) {
  return vents[phase>4.12?0:phase<1.95?1:2]
}

export function tubes(a:Plant) {
  return spring(a.phase).hulls.map(h=>envelope(a.p,h,a.size,a.yaw))
}

export const riseLimit=7.4

// Permeable seams cut across the broad thermal field. Use the existing
// site sample so mineral activity never advances the settlement RNG.
export function pressure(seed:number,a:Plant,heat:number) {
  if(a.phase>=1.54 && a.phase<=4.41) return 0
  const seam=noise(seed+42,a.p.x,a.p.z,11)
  const charge=.32+.35*(heat-.52)+.27*seam
  return smooth(0,.164,charge-a.priority)
}

// Older, interrupted systems have no active stream. The remaining
// outlets precipitate different material as they entrain cold water.
function sources(r:Renderer,a:Plant,seed:number,time:number,fade:number,d2:number) {
  const {p,yaw,phase,size}=a
  if(d2>=36**2 || !a.pressure) return
  const rows=spring(phase).rows
  const c=Math.cos(yaw)*size,s=Math.sin(yaw)*size
  const flow=current(seed,p.x,p.z,p.y,time)
  const k=fade*a.pressure*(1-smooth(21,36,Math.sqrt(d2)))
  function open(i:number,density:number) {
    const [x,y,z,,mouth]=rows[i]
    const radius=.454*mouth*size
    const origin=offset(p,c*x+s*z,size*y-.42*radius,c*z-s*x)
    const height=Math.min(-origin.y-.8,riseLimit,.93+radius*(i===0?73:56))
    if(height<.24 || !r.visible(offset(origin,0,height*.5,0),height*.862+radius)) return
    r.plume(origin,radius,height,flow,phase+i*1.544,density,k,time)
  }
  if(phase>4.41) {
    open(0,2.79)
    if(phase<5.174) open(4,1.77)
    if(phase>5.724) open(1,.938)
  } else {
    open(2,phase<.35?-.87:1.97)
    open(0,phase<.911?-.951:1.27)
  }
}

export function discharge(r:Renderer,a:Plant,fade:number,d2:number,seed:number,time:number) {
  sources(r,a,seed,time,fade,d2)
  const {p,yaw,phase,tone}=a
  const scale=a.size*fade
  if(!r.visible(p,scale*1.22) && !r.casts(p,scale*1.22)) return
  const span=scale*r.canvas.height/(2*r.sy*Math.sqrt(Math.max(.01,d2)))
  if(span<4) return
  const layer=span>226?0:span>83?1:2
  const f=layer===0?(span-226)/59:layer===1?(span-83)/17:0
  const tint=[tone*(1.04+.152*Math.cos(phase)),tone,tone*(.946+.122*Math.sin(2*phase))]
  r.assets.outcrop(spring(phase).id+layer,f>=1?0:f,sub(p,r.eye),yaw,scale,tint)
}
