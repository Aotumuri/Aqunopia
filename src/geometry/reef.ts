import { lerp, TAU, tint, vec, type Color } from '../core/math.ts'
import { sponge, ochre } from './columns.ts'
import { scrolls } from './scrolls.ts'
import { thickets } from './thicket.ts'
import { Mat, Mesh, STRIDE } from './mesh.ts'
import { oval, polar } from './shapes.ts'

// Keep the bends and open lumina of the parent colony at streaming
// distance. Only the larger stems are resolved at the last two tiers.
function tubes(lod:number,folded:boolean) {
  const mesh=new Mesh(),rows=folded?sponge:ochre
  const color:Color=folded?[.621,.356,.231]:[.789,.531,.164]
  const n=[13,8,5][lod]
  oval(mesh,vec(0,-.011,0),vec(.14,.094,.14),tint(color,.69),Mat.coral,n)
  for(let i=0;i<(lod?(folded?8:6):rows.length);i++) {
    const [x,y,z,a,b,c,u,v,w,r,h]=rows[i].map(q=>q*.001)
    const root=vec(x,y,z),end=vec(u,v,w)
    const bend=vec(2*a-(x+u)*.5,2*b-(y+v)*.5,2*c-(z+w)*.5)
    const axis=(t:number)=>lerp(lerp(root,bend,t),lerp(bend,end,t),t)
    const spans=lod===2 ? [[0,.83*r],[.61,r],[1,.69*r],[.91,h],[.65,.08*h]] :
      [[0,.75*r],[.31,.93*r],[.62,1.02*r],[.93,.96*r],[1,.712*r],[.995,h],[.91,h],[.45,.91*h],[.28,.07*h]]
    mesh.patch(n,spans.length-1,(s,f)=>{
      const [t,radius]=spans[Math.round(f*(spans.length-1))]
      const p=axis(t),theta=s*TAU
      const d=polar(theta,radius*(1+.059*Math.sin(3*theta+9*t+i)))
      const tilt=-.6*((u-x)*d.x+(w-z)*d.z)/(v-y)
      // Leave the furrow relief inside the same swept contact planes.
      return vec(.976*(p.x+d.x),.976*(p.y+t*t*tilt),.976*(p.z+d.z))
    },(_u,f)=>tint(color,f===.5?1.36:f>.62?.354:.92+.273*f),Mat.coral,
    {wrap:true,light:(_u,f)=>f>.62?.37:.66+.52*f})
  }
  return mesh.finish()
}

// Sample the same crown as art/labyrinth.py, excluding subpixel ridges.
function lobe(lod:number) {
  const mesh=new Mesh()
  mesh.patch([43,19,10][lod],[19,10,6][lod],(u,v)=>{
    const q=2.384*Math.max(.002,1-v),h=Math.cos(q),r=Math.sin(q)
    const x=r*Math.sin(TAU*u),z=r*Math.cos(TAU*u)
    const growth=.39+.057*Math.sin(5.1*x-1.234)*Math.cos(5.8*z+h*2.4)+
      .029*Math.sin(9.21*z+5*h)+.017*Math.sin(15*x+9*z+9*h)
    return vec(x*growth,.19+h*growth*.81,z*growth*.937)
  },[.647,.653,.274],Mat.folds,{wrap:true,light:(_u,v)=>.663+.428*v})
  // Project before interpolation to avoid a visible line at the pole.
  const v=mesh.vertices
  for(let i=0;i<v.length;i+=STRIDE) {
    const a=v[i+10]*TAU,d=.482*Math.max(.002,1-v[i+11])
    v[i+10]=.5+d*Math.sin(a)
    v[i+11]=.5+d*Math.cos(a)
  }
  return mesh.finish()
}

export const reefs={
  ...thickets,...scrolls,
  sponge:(lod:number)=>tubes(lod,true),
  ochre:(lod:number)=>tubes(lod,false),
  lobe,
}
