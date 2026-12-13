import { mix, PI, smooth, TAU, vec, type Color } from '../core/math.ts'
import { bodies } from '../life/species.ts'
import { Mat, Mesh } from './mesh.ts'
import { blend } from './scales.ts'
import { oval } from './shapes.ts'
import stations from './silver.json' with {type:'json'}

// Preserve the profile while a detailed swimmer streams, and in the
// small instanced silhouettes beyond the individually rigged group.
function section(t:number) {
  const x=mix(stations[0][0],stations[stations.length-1][0],t)
  let i=1
  while(i+1<stations.length && stations[i][0]<x) i++
  const a=stations[i-1], b=stations[i]
  return a.map((v,j)=>mix(v,b[j],(x-a[0])/(b[0]-a[0])))
}

export function silverfish(lod:number) {
  const mesh=new Mesh()
  const {flank,belly,back,fin}=bodies.silver
  const light=()=>6
  const shape=(u:number,v:number)=>{
    const [x,top,bottom,width,h]=section(v)
    const y=Math.cos(TAU*u)
    return vec(x,h+y*(y>0?top-h:h-bottom),width*Math.sin(TAU*u))
  }
  mesh.patch([22,16,8][lod],[33,19,9][lod],shape,(u,v)=>{
    const y=Math.cos(TAU*u)
    const tint=blend(blend(flank,belly,-y),back,smooth(.03,.788,y))
    return blend(tint,back,.47*smooth(.055,0,v))
  },Mat.skin,{light,wrap:true})
  mesh.patch([18,10,6][lod],2,(u,v)=>{
    const q=u*2-1
    return vec(-.383-v*(.072+.056*Math.abs(q)**1.87),q*(.022+.085*v),0)
  },fin,Mat.fin,{light})
  for(const [start,end,side,reach] of [[.19,.079,1,.044],[.053,-.314,1,.029],[.11,-.32,-1,.027]]) {
    mesh.patch([9,5,3][lod],1,(u,v)=>{
      const x=mix(start,end,u)
      const y=section((x+.394)/.873)[side>0?1:2]
      return vec(x-.038*v,y+side*(-.004+v*reach*Math.sin(PI*u)**.39),0)
    },fin,Mat.fin,{light})
  }
  if(lod<2) for(const side of [-1,1]) {
    mesh.patch(3,1,(u,v)=>vec(.218-.1*v-.013*u,-.064-.019*u-v*(.025+.017*u),
      side*(.018+.052*v)),[.61,.674,.603],Mat.fin,{light})
    mesh.patch(lod?4:10,2,(u,v)=>{
      const r=.158*v*(.61+.39*Math.cos(PI*.91*(u-.14)))
      return vec(.234-r,-.021*u-r*Math.sin(-.23+.77*u),side*(.049+.31*r))
    },fin,Mat.fin,{light})
    const p=vec(.383,.041,.039*side),ink:Color=[.014,.024,.034]
    oval(mesh,p,vec(.032,.032,.011),[.937,.889,.674],Mat.eye,lod?6:10,{light})
    oval(mesh,vec(p.x,p.y,.048*side),vec(.017,.018,.008),ink,Mat.eye,lod?5:8,{light})
  }
  return {...mesh.finish(),school:true}
}
