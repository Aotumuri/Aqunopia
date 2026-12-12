import { add, cross, lerp, madd, TAU, tint, unit, UP, vec, type Color, type Vec } from '../core/math.ts'
import { random } from '../core/random.ts'
import { Mat, Mesh } from './mesh.ts'
import { polar } from './shapes.ts'

// Small, sessile colonies share the substrate's parametric surface. They stay
// attached as the surrounding terrain is streamed at a different resolution.
type Substrate = (u: number,v: number)=>Vec
const palette: Color[] = [[.93,.385,.123],[.658,.205,.32],[.43,.49,.638],[.72,.659,.33]]

function cup(mesh: Mesh, p: Vec, normal: Vec, radius: number, color: Color, n: number, phase: number) {
  const x=unit(cross(normal,UP)),z=cross(x,normal)
  const points=[[-1.14,.54],[.36,.92],[.69,1],[.81,.84],[.75,.57],[.18,.42],[.1,.01]]
  mesh.patch(n,points.length-1,(u,v)=>{
    const [h,width]=points[Math.round(v*(points.length-1))]
    const a=u*TAU
    const r=radius*width*(1+.12*Math.sin(3*a+phase))
    const base=madd(p,normal,radius*(h+.13*Math.sin(a*4+phase)))
    return madd(madd(base,x,r*Math.cos(a)),z,r*Math.sin(a))
  },(_u,v)=>v===.5 ? [.987,.834,.52] : tint(color,v>.61?.42:1),Mat.coral,{wrap:true})
}

function frond(mesh: Mesh,p: Vec, back: Vec, angle: number, size: number, color: Color) {
  const dir=lerp(back,UP,.42)
  mesh.patch(1,4,(u,v)=>{
    const width=size*(.086+.094*Math.sin(4*v))*(u-.5)
    const base=madd(p,dir,(v-.45)*size)
    return add(add(base,polar(angle,.27*v*v*size)),polar(angle+1.57+v,width))
  },(_u,v)=>tint(color,.52+v*.76),Mat.leaf,{bend:(_u,v)=>.14*v*v})
}

export function encrust(mesh: Mesh, rock: Substrate, lod: number) {
  if(lod>1) return
  const rng=random(472)
  for(let j=0;j<14;j++) {
    const u=j*.381966, v=.52+.251*rng()
    const tone=palette[Math.floor(rng()*palette.length)]
    const start=rock(u,v)
    const normal=unit(add(start,vec(0,.13,0)))
    for(let i=0;i<6;i++) {
      const p=rock(u+Math.cos(i*2.4)*.006*i,v+Math.sin(i*2.4)*.009*i)
      const size=.015+.053*rng()
      const phase=rng()*TAU
      if(lod && i>1) continue
      if(j%3!==0) cup(mesh,p,normal,size,tone,lod?5:8,phase)
      else frond(mesh,p,normal,phase,.17+size*2,[.46,.71,.29])
    }
    if(j%3 && !lod) {
      // Hydroids around the base break the otherwise clean outline.
      for(let i=0;i<8;i++)
        frond(mesh,rock(u+.032*rng(),v-.014),normal,TAU*rng(),.119+.076*rng(),[.33,.59,.32])
    }
  }
}
