import { sub } from '../core/math.ts'
import type { Renderer } from '../render/renderer.ts'
import type { Plant } from './garden.ts'

type Tint = readonly [number,number,number]
const morphs: Readonly<Record<string,readonly [number,Tint]>>={
  peony:[40,[1.11,.98,1.06]],
  indigo:[40,[.39,1.16,3.78]],
  gold:[40,[1.19,2.09,.63]],
  sponge:[30,[1.11,.926,.78]],
  fan:[20,[1.09,1.27,.83]],
  ember:[10,[1.27,.89,.72]],
  antler:[10,[1.04,1.96,1.16]],
  violet:[10,[.46,.94,5.04]],
}

// The first nursery follows the opening shelf. Keep the same generation
// and collision anchors, including when detailed art is still streaming.
export function colony(r:Renderer,plant:Plant,scale:number,distanceSq:number) {
  const {p,model,size,yaw,phase,tone}=plant
  const variant=morphs[model]
  if(!variant || p.x*p.x+p.z*p.z>32*32) return false
  const expansion=variant[0]===40 ? 1.27 : 1
  const extent=size*scale*expansion
  const pixels=extent*r.canvas.height/(2*r.sy*Math.sqrt(Math.max(.01,distanceSq)))
  if(pixels<27 || !r.visible(p,extent*1.35)) return false
  const [base,palette]=variant
  // Less exposed satellite growth includes russet and ochre morphs.
  const tint=model==='sponge' && !plant.fixed ?
    (phase>3.9 ? [.64,.43,1.63] : phase<1.6 ? [1.09,.41,.53] : [.74,1.29,.93]) : palette
  const id=base+(pixels>164?0:pixels>66?1:2)
  return r.assets.plant(id,sub(p,r.eye),yaw,extent,
    [tint[0]*tone,tint[1]*tone*(1+.28*Math.sin(phase)),tint[2]*tone*(1+.31*Math.cos(phase))],model==='fan')
}
