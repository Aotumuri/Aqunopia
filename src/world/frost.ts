import { sub } from '../core/math.ts'
import type { Renderer } from '../render/renderer.ts'
import { envelope } from './envelope.ts'
import type { Plant } from './garden.ts'
import { profiles } from './profiles.ts'

// A compact upstanding ridge, a windward skirt, and overlapping lobes.
// All sizes are relative to the rock core, including its buried root.
function form(phase:number) {
  return phase<2 ? 'rime' : phase<4.24 ? 'druse' : 'firn'
}
const base={firn:160,rime:170,druse:180}

export function frozenBoundary(plant:Plant) {
  const {p,size,yaw,phase}=plant
  return envelope(p,profiles[form(phase)],size,yaw)
}

export function frozen(r:Renderer,plant:Plant,scale:number,distanceSq:number) {
  const {p,phase,tone,yaw}=plant
  const size=plant.size*scale
  if(!r.visible(p,size) && !r.casts(p,size)) return true
  const pixels=size*r.canvas.height/(2*r.sy*Math.sqrt(Math.max(.01,distanceSq)))
  if(pixels<5) return true
  const shape=form(phase)
  const tier=pixels>237 ? 0 : pixels>78 ? 1 : 2
  const id=base[shape]+tier
  return r.assets.instance(id,sub(p,r.eye),yaw,size,
    [tone*(.916+.14*Math.sin(phase)),tone,tone*(1.+.113*Math.cos(phase))])
}
