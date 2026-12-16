import { TAU, tint, vec, type Color } from '../core/math.ts'
import { Mat, Mesh } from './mesh.ts'
import { pipe } from './shapes.ts'
import { stations,shelves } from './scroll-stations.ts'

// Keep the major cups of the sculpture before its mesh is resident and
// beyond the range of the last tier. Omit fine fluting and polyp relief.
function scroll(lod:number,color:Color,plates=stations) {
  const mesh=new Mesh()
  const {sin,cos}=Math
  const sides=[79,26,9][lod],steps=[14,6,2][lod]
  const bands=Array.from({length:steps+1},(_,j)=>{
    const v=j/steps,t=sin(Math.PI*v)
    return {t,pleat:.52*sin(9*t),fold:t**1.85,thickness:.141*(1-t)**1.52,
      nodule:lod?0:.056*Math.exp(-65*(t-.784)**2),rounding:lod?+(v>.5):.5+.5*Math.tanh((v-.5)*13)}
  })
  for(let i=0;i<plates.length;i++) {
    const [angle,width,height,a,b,c,d,e,tilt,curl,reach,sweep]=plates[i].map(x=>x*.001)
    const sx=sin(angle),sz=cos(angle)
    const cx=.047*cos(i)+width*reach*sx,cz=.041*sin(i)+width*reach*sz
    // Each radial line shares one irregular margin with the underside.
    const rays=Array.from({length:sides+1},(_,j)=>{
      const q=-TAU*j/sides
      const arm=sin(4*q+b)+.52*sin(2*q+e)
      const bite=.092*Math.max(0,sin(5*q+e))**14*Math.max(0,cos(3*q+b))
      const fold=.051*sin(6*q+.83*arm+a)+.037*sin(11*q+b)+.014*sin(19*q+c)
      const rim=fold+.008*cos(33*q+c)-bite
      const r=width*(.891+.173*cos(q)+rim)
      const run=r*cos(q),across=r*sin(q)*sweep
      return {q,x:run*sx+across*sz,z:run*sz-across*sx,back:Math.max(0,-cos(q))**2,
        lift:tilt*cos(q+b),flare:curl*(.84+.426*cos(q+d)+.198*sin(3*q+e)),
        tip:.0098+.0017*sin(7*q+b),fine:.004*sin(63*q+e),shift:9*q+b+.37*sin(26*q)}
    })
    mesh.patch(sides,steps,(u,v)=>{
      const band=bands[Math.round(steps*v)],{t}=band
      const ray=rays[Math.round(sides*u)],{q}=ray
      const wave=.048*sin(5*q+1.42*t+a)+.026*cos(11*q-t+c)+.017*sin(15*q+t+d)
      const pleat=lod?0:.008*cos(36*q+band.pleat+c)+ray.fine
      const back=ray.back*t*t
      const nodule=lod?0:band.nodule*Math.max(0,sin(ray.shift+2*t))**6
      const rise=nodule+ray.flare*t*t+ray.lift*t+(wave*t+pleat)*band.fold-back*(.209+.43*curl)
      const x=cx+(.009+.991*t)*ray.x,z=cz+(.009+.991*t)*ray.z
      const throat=Math.max(0,1-Math.sqrt(x*x+z*z)/.234)**1.56
      const gauge=ray.tip+width*(band.thickness+.073*back)+.084*throat
      const h=height+width*rise-band.rounding*gauge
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
