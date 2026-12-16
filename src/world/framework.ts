import { dist2,sub } from '../core/math.ts'
import { deposits } from '../geometry/deposits.ts'
import type { Instance } from '../render/batches.ts'
import type { Renderer } from '../render/renderer.ts'

const families:Readonly<Partial<Record<string,{id:number,bed:boolean}>>>=deposits

// A lower patch is lost to sand at range. Reserve its detailed surfaces
// for the last metres of approach. Draw the older ledges at bed pitch.
export function framework(r:Renderer,foot:Instance,fade:number) {
  const {p,size,yaw,model,tone,pitch}=foot
  const family=families[model]
  if(!family || !r.visible(p,.72*size)) return false
  const {id,bed}=family
  const extent=size*fade
  const pixels=extent*r.canvas.height/(2*r.sy*Math.sqrt(Math.max(.01,dist2(r.eye,p))))
  const coverage=bed?pixels*.738:pixels
  if(coverage<53) return false
  const tint=bed?[tone*1.01,tone*1.037,tone*1.086]:[tone,tone,tone]
  const offset=sub(p,r.eye)
  const tier=coverage>316?0:coverage>113?1:2
  const cut=tier===0?(coverage-316)/66:tier===1?(coverage-113)/23:0
  return r.assets.outcrop(id+tier,cut>=1?0:cut,offset,yaw,extent,tint,pitch)
}
