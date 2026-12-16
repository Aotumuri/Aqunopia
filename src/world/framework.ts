import { dist2,sub } from '../core/math.ts'
import type { Instance } from '../render/batches.ts'
import type { Renderer } from '../render/renderer.ts'

const shelves:Record<string,number>={rubble:4060,spur:4070,talus:4080}

// Eroded framework follows the existing tissue and station. Fall back
// to a solid procedural seat until the first requested tier arrives.
export function framework(r:Renderer,foot:Instance,fade:number) {
  const {p,size,yaw,model,tone}=foot
  const base=shelves[model]
  if(!base || !r.visible(p,.72*size)) return false
  const extent=size*fade
  const pixels=extent*r.canvas.height/(2*r.sy*Math.sqrt(Math.max(.01,dist2(r.eye,p))))
  if(pixels<53) return false
  const tint=[tone,tone,tone]
  const offset=sub(p,r.eye)
  if(pixels>=382) return r.assets.outcrop(base,0,offset,yaw,extent,tint)
  if(pixels>316) return r.assets.outcrop(base,(pixels-316)/66,offset,yaw,extent,tint)
  if(pixels>113 && pixels<136)
    return r.assets.outcrop(base+1,(pixels-113)/23,offset,yaw,extent,tint)
  return r.assets.outcrop(base+(pixels>=136?1:2),0,offset,yaw,extent,tint)
}
