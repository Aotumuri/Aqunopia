import { mix, PI, smooth, TAU, vec, type Color } from '../core/math.ts'
import { bodies } from '../life/species.ts'
import { strokeAt } from '../life/jack.ts'
import { Mat, Mesh, STRIDE } from './mesh.ts'
import { blend } from './scales.ts'
import { oval } from './shapes.ts'
import { profile } from './sections.ts'
import stations from './jack.json' with {type:'json'}

// The instanced school carries the same crest, peduncle and eye landmarks
// as the skinned swimmer, including during the first library request.
const section=profile(stations)
const light=()=>11
const {flank,belly,back,fin}=bodies.jack

function pigment(u:number,x:number) {
  const y=Math.cos(TAU*u)
  const base=blend(blend(flank,belly,-y),back,smooth(-.146,.63,y))
  const stripe=Math.abs(y-.053-.153*smooth(.433,.843,x))
  return blend(base,fin,smooth(.254,.086,stripe)*(.87-.46*x))
}

function foils(mesh:Mesh,lod:number) {
  mesh.patch([24,14,8][lod],2,(u,v)=>{
    const q=2*u-1,a=Math.abs(q)
    return vec(-.355-v*(.059+.091*a**1.56-.008*a**16),
      .001+q*(.018+v*(.06+.052*a**4)),0)
  },(u,v)=>blend(fin,back,.68*smooth(.74,1,Math.abs(u*2-1))+.27*(1-v)),Mat.fin,{light})
  for(const [a,b,s,rigid] of [[.219,.082,1,true],[.061,-.304,1,false],[-.067,-.302,-1,false]] as const) {
    const color:Color=s>0?[.285,.279,.157]:[.676,.526,.267]
    mesh.patch([15,9,5][lod],2,(u,v)=>{
      const x=mix(a,b,u)-v*(.017+.047*Math.sin(PI*(.241+u*.73))**2)
      const y=section((x+.367)/.858)[s>0?1:2]
      const reach=rigid?.004+.041*Math.sin(PI*u)**.73:.018+.041*Math.exp(-((u-.14)**2)*39)
      return vec(x,y+s*(reach*v-.004),0)
    },color,Mat.fin,{light})
  }
}

export function jack(lod:number) {
  const mesh=new Mesh()
  mesh.patch([24,16,8][lod],[36,19,10][lod],(u,v)=>{
    const [x,top,bottom,width,h]=section(v)
    const y=Math.cos(TAU*u)
    return vec(x,h+y*(y>0?top-h:h-bottom),width*Math.sin(TAU*u)*(1-.069*Math.sin(3.7*y)+.046*y))
  },pigment,Mat.skin,{light,wrap:true})
  foils(mesh,lod)
  if(lod<2) for(const s of [-1,1]) {
    mesh.patch(4,2,(u,v)=>vec(.165-.017*u-.122*v*(1-.49*u),-.103-.005*u-v*(.024+.036*u),
      s*(.021+.011*u+.036*v)),fin,Mat.fin,{light})
    mesh.patch(lod?6:11,2,(u,v)=>{
      const r=.127*v*(1-.407*u**2.21+.079*Math.sin(PI*u))
      return vec(.204-.012*u-r,-.029*u-r*Math.sin(-.112+.631*u),s*(.069+.36*r))
    },[.141,.203,.221],Mat.fin,{light})
    oval(mesh,vec(.353,.033,.058*s),vec(.021,.021,.009),[.789,.58,.193],Mat.eye,lod?6:9,{light})
    oval(mesh,vec(.353,.033,.064*s),vec(.012,.012,.007),[.019,.023,.029],Mat.eye,lod?5:7,{light})
  }
  // This material has no image UVs. Store the local sine, cosine
  // and turn coefficients in the three otherwise unused attributes.
  const v=mesh.vertices
  for(let i=0;i<v.length;i+=STRIDE) {
    const [sin,cos,bank]=strokeAt(v[i])
    v[i+10]=sin
    v[i+11]=cos
    v[i+12]=bank
  }
  return {...mesh.finish(),school:true}
}
