import { TAU, tint, vec, type Color } from '../core/math.ts'
import { Mat, Mesh } from './mesh.ts'
import { pipe } from './shapes.ts'
import { stations,shelves } from './scroll-stations.ts'

// Keep the major cups of the sculpture before its mesh is resident and
// beyond the range of the last tier. Omit fine fluting and polyp relief.
function scroll(lod:number,color:Color,plates=stations) {
  const mesh=new Mesh()
  const {sin,cos}=Math
  const sides=[62,21,8][lod],steps=[8,4,2][lod]
  for(let i=0;i<plates.length;i++) {
    const [angle,width,height,a,b,c,d,e,tilt,curl,reach,sweep]=plates[i].map(x=>x*.001)
    const sx=sin(angle),sz=cos(angle)
    mesh.patch(sides,steps,(u,v)=>{
      const q=-u*TAU,t=1.-Math.abs(2*v-1.)
      const arm=sin(4*q+b)+.52*sin(2*q+e)
      const bite=.092*Math.max(0,sin(5*q+e))**14*Math.max(0,cos(3*q+b))
      const fold=.051*sin(6*q+.83*arm+a)+.037*sin(11*q+b)+.014*sin(19*q+c)
      const rim=fold+.008*cos(33*q+c)-bite
      const r=width*(.009+.991*t)*(.891+.173*cos(q)+rim)
      const run=width*reach+r*cos(q),across=r*sin(q)*sweep
      const flare=.84+.426*cos(q+d)+.198*sin(3*q+e)
      const wave=.048*sin(5*q+1.42*t+a)+.026*cos(11*q-t+c)+.017*sin(15*q+t+d)
      const pleat=lod?0:.008*cos(36*q+.52*sin(t*9)+c)+.004*sin(63*q+e)
      const back=Math.max(0,-cos(q))**2*t*t
      const rise=curl*flare*t*t+tilt*t*cos(q+b)+(wave*t+pleat)*t**1.85-back*(.209+.43*curl)
      const x=.047*cos(i)+run*sx+across*sz,z=.041*sin(i)+run*sz-across*sx
      const throat=Math.max(0,1-Math.hypot(x,z)/.234)**1.56
      const gauge=.0098+.0017*sin(7*q+b)+width*(.141*(1-t)**1.52+.073*back)+.084*throat
      const h=height+width*rise-(v>.5?gauge:0)
      return vec(x*.923,.009+.914*h,z*.923)
    },(_u,v)=>tint(color,v===.5?1.061:v>.5?.794:1.003),Mat.whorl,
    {wrap:true,light:(_u,v)=>v>.5?.811:.764+.432*v})
  }
  pipe(mesh,[vec(0,-.09,0),vec(0,.01,0),vec(0,.321,0)],[.103,.127,.049],color,Mat.coral,[11,7,4][lod])
  return mesh.finish()
}

const ochre:Color=[.642,.488,.217],dusk:Color=[.295,.277,.451],rose:Color=[.648,.323,.236]
export const scrolls={
  ochreScroll:(lod:number)=>scroll(lod,ochre),
  duskScroll:(lod:number)=>scroll(lod,dusk),
  roseScroll:(lod:number)=>scroll(lod,rose),
  ochrePlate:(lod:number)=>scroll(lod,ochre,shelves),
  duskPlate:(lod:number)=>scroll(lod,dusk,shelves),
  rosePlate:(lod:number)=>scroll(lod,rose,shelves),
}
