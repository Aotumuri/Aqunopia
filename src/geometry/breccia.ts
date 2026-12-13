import { add, cross, madd, PI, TAU, tint, unit, UP, vec, type Color, type Vec } from '../core/math.ts'
import { noise, random } from '../core/random.ts'
import { Mat, Mesh } from './mesh.ts'
import { polar } from './shapes.ts'

// A split chunk has an abraded upper surface, a steeper lower fracture
// and a pocket where the cement has weathered out. It can lie in sand
// or partly protrude through the older framework of a reef.
export function clast(mesh:Mesh,p:Vec,r:number,a:number,seed:number,lod:number,color:Color) {
  const axis=polar(a,1),side=polar(a+PI*.5,1)
  const upper=.39+.11*Math.sin(seed),long=1.13+.35*Math.cos(.4*seed)
  mesh.patch([16,9,6][lod],[9,5,3][lod],(u,v)=>{
    const q=TAU*u,b=(v-.5)*(PI-.008),x=Math.cos(q),z=Math.sin(q)
    const dent=noise(seed,x+b*.32,z-b*.47,.645)
    const chip=.18*Math.exp(-18*(x+.49-.37*b)**2)
    const section=(1.+.253*dent+.124*Math.sin(q*3+a)+.107*Math.cos(q*5-seed)-chip)
    const width=r*Math.cos(b)**.592*section
    const h=Math.sin(b)*(b>0?upper:.79)+.106*dent-.118*x+.124*z
    const d=madd(madd(p,axis,width*x*long),side,.823*z*width)
    return vec(d.x,d.y+r*h,d.z)
  },(u,v)=>tint(color,.78+.204*v+.142*Math.cos(3*u*TAU+seed+v)),Mat.carbonate,
  {wrap:true,light:(_u,v)=>.436+.624*v})
}

// Uneven wall, oblique break and a dark recessed axial canal. Short
// lateral corallites remain where much of the outer surface wore away.
export function shard(mesh:Mesh,p:Vec,a:number,r:number,length:number,angle:number,lod:number,seed:number) {
  const axis=unit(polar(a,1,angle)),side=unit(cross(UP,axis)),face=cross(axis,side)
  const rings=lod ? [[0,1],[.54,1.12],[.97,.84],[1,.07]] :
    [[0,.73],[.19,1.01],[.34,.933],[.57,1.203],[.71,1.057],[.86,.95],
      [.984,.836],[1,.642],[.96,.25],[.76,.215],[.755,0]]
  const center=(t:number)=>madd(madd(p,axis,length*t),side,r*.63*Math.sin(t*5+seed))
  const warm:Color=seed%3?[.78,.714,.573]:[.838,.615,.527]
  mesh.patch(lod?5:11,rings.length-1,(u,v)=>{
    const [t,span]=rings[Math.round(v*(rings.length-1))]
    const q=u*TAU
    const radius=span*r*(1.+.127*Math.cos(4*q+seed+t*5)+.098*Math.sin(3*q+seed))
    const lip=t>.75?r*(.195*Math.sin(q*3+seed)+.316*Math.cos(q+seed)):0
    return madd(madd(madd(center(t),side,Math.cos(q)*radius),face,Math.sin(q)*radius),axis,lip)
  },(_u,v)=>tint(warm,v>.76?.271:v>.54?1.28:.89),Mat.carbonate,
  {wrap:true,light:(_u,v)=>.72+.29*v})
  if(lod) return
  for(let k=0;k<4;k++) {
    const q=seed+2.4*k
    const rib=add(madd(vec(),side,Math.sin(q)),madd(vec(),face,Math.cos(q)))
    const bud=madd(center(.25+k*.15),rib,r*.916)
    clast(mesh,bud,r*(.291+.241*Math.abs(Math.sin(q))),q,seed+k,1,warm)
  }
}

export function breccia(lod:number,seed:number) {
  const mesh=new Mesh(),rng=random(seed+144)
  const color:Color=seed%2?[.68,.514,.423]:[.831,.773,.635]
  clast(mesh,vec(),.336,.5,seed,lod,color)
  if(lod<2) {
    const n=1+seed%4
    for(let i=0;i<n;i++) {
      const a=i*2.4+rng()*1.58
      const p=polar(a,.114+.136*rng(),.012+rng()*.058)
      clast(mesh,p,.073+rng()*.094,a,seed+i,lod,tint(color,.94+.246*rng()))
    }
    if(seed%3) {
      const a=rng()*TAU
      shard(mesh,polar(a,-.219,.056),a,.056,.64,.237,lod,seed)
      if(!lod) shard(mesh,polar(a+.624,.161,.129),a+1.108,.034,.226,.52,lod,seed+3)
    }
  }
  return mesh.finish()
}
