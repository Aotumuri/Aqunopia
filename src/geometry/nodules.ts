import { TAU, tint, vec, type Color, type Vec } from '../core/math.ts'
import { Mat, Mesh } from './mesh.ts'

// A concretion grows around one or two hard nuclei. Fused lobes retain
// a dark groove. Fractured fragments have flatter, sloping upper faces.
// Keep the same radial profile through each reduction and bury the rim.
function pebble(lod:number,kind:number,color:Color) {
  const mesh=new Mesh()
  const nu=[26,13,7][lod],nv=[11,5,3][lod]
  const twin=kind===1,broken=kind===2
  const power=broken?.622:.859
  const shape=(s:number)=>Math.sign(s)*Math.abs(s)**power
  function section(u:number,v:number) {
    const ring=-.814+2.338*v
    const r=Math.cos(ring),a=u*TAU
    const x=shape(Math.cos(a)*r),z=-shape(Math.sin(a)*r)
    const ridge=.101*Math.sin(3*a+1.4*kind)+.087*Math.sin(5*a+kind-ring)+.042*Math.cos(7*a-.78*kind)
    const wear=.046*Math.cos(9*a+ring*4)*r+.036*Math.sin(21*x+6*z)
    const width=1+r*ridge+wear
    const cleft=twin?Math.exp(-52*(x+.167*z-.03)**2):0
    const chip=broken?Math.max(0.,.41*x+.174*z+.089):0
    const depth=(.379-.102*cleft+.053*x+wear*.61)*width
    const y=shape(Math.sin(ring))
    const high=(broken?.292:.381)*(1.-.316*cleft-chip+.156*x-.181*z)
    const fold=.032*Math.sin(11*x+3*z+kind)+.017*Math.cos(17*z-4*x)
    const crown=high*y-.034+fold+wear*.439
    const tip=broken?.498:twin?.477:.408
    return vec(x*width*tip+.073*z,crown,z*depth)
  }
  mesh.patch(nu,nv,section,(u,v)=>{
    const p=section(u,v)
    const spice=.118*Math.sin(17*p.x+8*p.z)+.087*Math.cos(31*p.z-15*p.y)
    return tint(color,.932+.176*v+spice)
  },Mat.nodule,{wrap:true,light:(u,v)=>{
    const p=section(u,v)
    return .583+.417*Math.min(1,Math.max(0,4.6*p.y+.195))
  }})
  const apex=mesh.vertex(section(0,(.814+Math.PI/2)/2.338),vec(0,1,0),color,Mat.nodule)
  const tip=nv*(nu+1)
  for(let i=0;i<nu;i++) mesh.tri(tip+i,tip+i+1,apex)
  if(lod<2) bank(mesh,section,lod)
  return mesh.finish()
}

// A low wedge of silt wraps the buried section. Its outer edge ducks
// into the terrain at a shallow angle, leaving an irregular boundary.
function bank(mesh:Mesh,shape:(u:number,v:number)=>Vec,lod:number) {
  const n=lod?10:20
  const levels=lod?[[.711,.044,.223],[1.133,.024,.799],[1.556,-.026,1]]:
    [[.638,.044,.171],[.996,.049,.367],[1.122,.029,.769],[1.31,.005,.976],[1.541,-.021,1]]
  const first=mesh.count
  for(const [scale,h,l] of levels) for(let i=0;i<n;i++) {
    const u=i/n,a=TAU*u
    const {x,z}=shape(u,.382)
    const fan=scale*(1.+.031*Math.cos(3*a)+.041*Math.cos(5*a+.53))
    const y=h+.009*Math.sin(4*a+scale)-.008*Math.sin(6*a+2*scale)
    mesh.vertex(vec(fan*x,y,fan*z),vec(.19*x,1,.19*z),[1,1,1],Mat.silt,0,0,0,l)
  }
  for(let j=0;j<levels.length-1;j++) for(let i=0;i<n;i++){
    const k=first+n*j+i,b=first+n*j+(i+1)%n
    mesh.quad(k,k+n,b+n,b)
  }
}

export const nodules={
  clinker:(lod:number)=>pebble(lod,0,[.207,.188,.167]),
  fused:(lod:number)=>pebble(lod,1,[.171,.172,.179]),
  spall:(lod:number)=>pebble(lod,2,[.303,.307,.294]),
}
