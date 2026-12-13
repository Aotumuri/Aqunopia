import { dist2, dot, scale, vec, type Vec } from '../core/math.ts'
import { outcrop } from './colonies.ts'
import type { Plant } from './garden.ts'
import type { Renderer } from '../render/renderer.ts'

// Scaled space turns an ellipsoid wholly inside the rock into a sphere.
// The per-family lower bounds are tested on every tessellation.
const cores={crest:.594,lip:.644,knoll:.653}
export const upright=.742
const relative=(a:Vec,b:Vec)=>vec(a.x-b.x,(a.y-b.y)/upright,a.z-b.z)

export function core(a:Plant) {
  if(a.model!=='boulder' || !a.fixed || a.size<.625) return
  const name=outcrop(a.p,a.phase)
  if(name==='limestone') return
  return {p:a.p,radius:a.size*cores[name]}
}

type Core=NonNullable<ReturnType<typeof core>>
export type CoreList=Core[]
export function screens(items:CoreList,r:Renderer) {
  const cones=[]
  for(const {p,radius} of items) {
    if(dist2(p,r.eye)>22*22 || !r.visible(p,radius)) continue
    const a=relative(r.eye,p),distance=Math.sqrt(dot(a,a))
    if(distance<=radius) continue
    cones.push({p,direction:scale(a,1/distance),sine:radius/distance,
      cosine:Math.sqrt(1-(radius/distance)**2),radius})
  }
  return cones
}

export type Screens=ReturnType<typeof screens>

// Behind the centre plane and wholly in the eye's tangent cone. Reject
// only colour submissions. The sun still sees the back of the reef.
export function hidden(cones:Screens,p:Vec,radius:number) {
  const size=radius/upright
  for(const c of cones) {
    const a=relative(p,c.p)
    const axial=dot(a,c.direction)
    if(axial>=-size) continue
    const margin=c.radius-c.sine*axial-size
    if(margin<=0) continue
    if((dot(a,a)-axial*axial)*c.cosine*c.cosine<margin*margin) return true
  }
  return false
}
