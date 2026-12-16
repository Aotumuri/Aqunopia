import { mix, PI, smooth, TAU, vec, type Color } from '../core/math.ts'
import { bodies } from '../life/species.ts'
import { flexAt } from '../life/pectoral.ts'
import { Mat, Mesh, STRIDE } from './mesh.ts'
import { blend } from './scales.ts'
import { oval } from './shapes.ts'
import { profile } from './sections.ts'
import wrasse from './wrasse.json' with {type:'json'}
import chromis from './chromis.json' with {type:'json'}

type Fish = 'wrasse' | 'chromis'

function caudal(mesh:Mesh,lod:number,small:boolean,color:Color,light:()=>number) {
  mesh.patch([24,14,8][lod],3,(u,v)=>{
    const q=2*u-1,t=Math.abs(q)
    const run=small?.092+.191*t**1.82-.007*t**19:.129+.038*smooth(.32,.968,t)+.006*q-.008*t**21
    const rise=small?.039+.063*v+.024*v*v*q*q:.047+.042*v+.004*v*q*q
    return vec((small?-.221:-.332)-run*v,.002+q*rise+.006*v*q*q,0)
  },color,Mat.fin,{light})
}

function paired(mesh:Mesh,lod:number,small:boolean,tint:Color,light:()=>number) {
  if(lod===2) return
  for(const side of [-1,1]) {
    mesh.patch(lod?5:9,2,(u,v)=>{
      const span=(small?.176:.187)*v*(.753+.254*Math.cos(PI*(u-.15))-.126*u**7-.094*(1-u)**12)
      const angle=(small?.377:.469)-(small?.739:.593)*u
      return vec((small?.281:.155)-.023*u-span*Math.cos(angle),
        -.011-.044*u+span*Math.sin(angle),side*((small?.071:.079)+.418*span))
    },(u,v)=>blend(tint,small?[.142,.518,.424]:[.084,.36,.316],.81-.32*v+.11*u),Mat.fin,{light})
    const x=small?.418:.327,y=small?.029:.062,r=small?.0282:.0147,z=small?.046:.065
    const iris:Color=small?[.106,.488,.542]:[.562,.418,.146]
    oval(mesh,vec(x,y,z*side),vec(r,r,.008),iris,Mat.eye,lod?6:9,{light})
    oval(mesh,vec(x+.002,y,(z+.007)*side),vec(r*.56,r*.56,.005),[.009,.014,.02],Mat.eye,lod?5:7,{light})
  }
}

// Continue the same authored spine and spread into the instanced shoal.
export function lagoon(lod:number,kind:Fish,initial=false) {
  const mesh=new Mesh(),small=kind==='chromis'
  const light=()=>small?13:initial?14:12
  const {back,flank,belly}=bodies[kind]
  const fin:Color=initial?[.118,.287,.188]:bodies[kind].fin
  const section=profile(small?chromis:wrasse)
  const root=small?-.239:-.364
  mesh.patch([24,16,10][lod],[33,18,11][lod],(u,v)=>{
    const [x,top,bottom,width,h]=section(v)
    const y=Math.cos(TAU*u),s=Math.sin(TAU*u)
    const flare=smooth(root+.08,root,x)
    return vec(x-(small?.024:.04)*flare*s*s,h+y*(y>0?top-h:h-bottom),
      s*width*(1-.069*Math.sin(3.7*y)+.046*y)*(1-.673*flare*flare))
  },(u,v)=>{
    const y=Math.cos(TAU*u)
    if(initial) {
      const green:Color=[.067,.304,.183]
      const spots=smooth(.18,.998,Math.sin(62*v))*smooth(.629,.321,Math.abs(y))
      return blend(blend(green,[.347,.101,.081],.79*spots),[.297,.422,.273],-y)
    }
    const base=blend(blend(flank,belly,-y),back,smooth(.118,.826,y))
    return small?base:blend(base,[.498,.082,.133],smooth(.756,.881,v)*smooth(.047,.962,y))
  },Mat.skin,{light,wrap:true})
  caudal(mesh,lod,small,fin,light)
  for(const top of [false,true]) {
    mesh.patch([18,10,6][lod],2,(u,v)=>{
      const start=small?(top?.296:.081):(top?.201:-.017)
      const x=mix(start,small?-.181:-.291,u)-v*(.017+.059*Math.sin(PI*u*.75))
      const y=section((x-root)/((small?.491:.486)-root))[top?1:2]
      const r=.012+(small||!top?.047:.025)*Math.sin(PI*u)**.76
      return vec(x,y+(top?1:-1)*(v*r-.004),0)
    },fin,Mat.fin,{light})
  }
  paired(mesh,lod,small,fin,light)
  const v=mesh.vertices
  for(let i=0;i<v.length;i+=STRIDE) {
    const [sine,cosine,turn]=flexAt(v[i],small)
    v[i+10]=sine
    v[i+11]=cosine
    v[i+12]=turn
  }
  return {...mesh.finish(),school:true}
}
