import { sub } from '../core/math.ts'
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

export function discharge(r:Renderer,a:Plant,fade:number,d2:number) {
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
