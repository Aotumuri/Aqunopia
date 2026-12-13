import { TAU, tint, vec, type Color } from '../core/math.ts'
import { Mat, Mesh } from './mesh.ts'
import { pipe } from './shapes.ts'
import { stations } from './scroll-stations.ts'

// Keep the major cups of the sculpture before its mesh is resident and
// beyond the range of the last tier. Omit fine fluting and polyp relief.
function scroll(lod:number,color:Color) {
  const mesh=new Mesh()
  const {sin,cos}=Math
  const sides=[31,14,8][lod],steps=[6,4,2][lod]
  for(let i=0;i<stations.length;i++) {
    const [angle,width,height,a,b,c,d,e,tilt,curl,reach,sweep]=stations[i].map(x=>x*.001)
    const sx=sin(angle),sz=cos(angle)
    mesh.patch(sides,steps,(u,v)=>{
      const q=-u*TAU,t=1.-Math.abs(2*v-1.)
      const rim=.062*sin(6*q+a)+.043*sin(11*q+b)+.016*sin(17*q+c)
        -.104*Math.max(0,sin(7*q+e))**8*Math.max(0,cos(3*q+b))
      const r=width*(.031+.969*t)*(.891+.173*cos(q)+rim)
      const run=width*reach+r*cos(q),across=r*sin(q)*sweep
      const flare=.79+.39*cos(q+d)+.22*sin(3*q+e)
      const wave=.086*sin(5*q+1.42*t+a)+.033*cos(11*q-t+c)
      const rise=curl*flare*t*t+tilt*t*cos(q+b)+wave*t**2.85
      const h=height+width*rise-(v>.5?.011+width*.087*(1-t):0)
      return vec((.047*cos(i)+run*sx+across*sz)*.923,.018+.862*h,
        (.041*sin(i)+run*sz-across*sx)*.923)
    },(_u,v)=>tint(color,v===.5?1.17:v>.5?.742:.914),Mat.coral,
    {wrap:true,light:(_u,v)=>v>.5?.467:.671+.323*v})
  }
  pipe(mesh,[vec(0,-.09,0),vec(0,.01,0),vec(0,.28,0)],[.15,.16,.062],color,Mat.coral,[11,7,4][lod])
  return mesh.finish()
}

export const scrolls={
  ochreScroll:(lod:number)=>scroll(lod,[.736,.56,.186]),
  duskScroll:(lod:number)=>scroll(lod,[.338,.305,.571]),
  roseScroll:(lod:number)=>scroll(lod,[.598,.251,.236]),
}
