import { PI, TAU, tint, vec, type Color } from '../core/math.ts'
import { Mat, Mesh } from './mesh.ts'
import { oval } from './shapes.ts'
import { profile } from './sections.ts'

// Silhouette for distant instancing and while the full skin is streaming.
// The shell, head and paddles share a stroke and body attitude.
const light=()=>9
const skull=profile([
  [.169,.044,-.061,.105],[.29,.038,-.058,.059],[.346,.043,-.05,.055],
  [.414,.065,-.05,.061],[.457,.061,-.042,.052],[.496,.044,-.023,.033],
  [.513,.006,.0,.003],
])
const blade=profile([
  [0,.159,-.026,.054,.055],[.246,.214,-.032,.167,.069],[.36,.252,-.039,.214,.049],
  [.515,.281,-.044,.282,.058],[.639,.28,-.044,.346,.073],[.765,.253,-.038,.411,.079],
  [.872,.211,-.028,.465,.06],[.946,.168,-.019,.5,.042],[1,.132,-.009,.517,.004],
])
const steer=profile([
  [0,-.212,-.041,.052,.043],[.365,-.346,-.047,.123,.051],
  [.556,-.411,-.049,.169,.07],[.715,-.461,-.044,.211,.083],
  [.882,-.501,-.037,.245,.062],[1,-.521,-.035,.277,.004],
])

export function turtle(lod:number) {
  const mesh=new Mesh(),n=[35,18,11][lod]
  const keratin:Color=[.326,.271,.197],skin:Color=[.368,.326,.241]
  mesh.patch(n,[21,12,7][lod],(u,v)=>{
    const a=u*TAU,c=Math.cos(a),s=Math.sin(a)
    const r=.003+.997*Math.sin(v*PI)
    const top=Math.cos(PI*v)
    const y=(top>0?.152:.096)*top+.015*r*r*c+.038*r**6*Math.max(0,c)**5
    return vec(-.071+.381*r*c-.02*Math.max(0,c)**38*r**5,y,.322*r*s*(1+.122*c-.035*c*c))
  },(u,v)=>v>.5?[.728,.656,.466]:tint(keratin,.87+.35*Math.sin(36*u+17*v)),Mat.wing,{wrap:true,light})
  mesh.patch([16,9,6][lod],[18,10,7][lod],(u,v)=>{
    const [x,high,low,width]=skull(v)
    return vec(x,(high+low+(high-low)*Math.cos(u*TAU))*.5,width*Math.sin(u*TAU))
  },(u,v)=>Math.cos(u*TAU)<-.37?[.737,.612,.491]:tint(skin,.91+.36*Math.sin(38*u+46*v)),Mat.wing,{wrap:true,light})
  for(const s of [1,-1]){
    if(!lod) oval(mesh,vec(.454,.033,.047*s),vec(.016,.009,.008),[.006,.004,.004],Mat.wing,10,{light})
    for(const front of [true,false]){
      mesh.patch([12,7,5][lod],front?[20,10,7][lod]:[11,6,5][lod],(u,v)=>{
        const [,x,y,z,a]=(front?blade:steer)(v)
        const t=Math.sin(u*TAU)*a
        const h=.003+.041*(1.-v)**1.27
        return vec(x+t*(front?.91:.64),y+Math.cos(u*TAU)*h,s*(z+t*(front?.32*v:.72)))
      },(u,v)=>Math.cos(u*TAU)<-.19?[.623,.599,.462]:tint(skin,1.15+.54*Math.sin(34*u+44*v)),
      Mat.wing,{wrap:true,flip:s>0,light,bend:(_u,v)=>front?v:0})
    }
  }
  return mesh.finish()
}
