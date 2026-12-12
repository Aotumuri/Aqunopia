import { add, clamp, cross, madd, scale, PI, TAU, sub, tint, unit, vec, type Vec } from '../core/math.ts'
import { noise, random } from '../core/random.ts'
import { Mesh, Mat, STRIDE } from './mesh.ts'
import { encrust } from './encrusting.ts'

// Undercut bedding planes and cross joints cut across one another. Sample
// the same displaced surface at every resolution and for all attachments.
function surface(seed:number) {
  const rng=random(seed)
  const strike=.46*rng()-.23, inclination=.27*rng()-.16, band=rng()*TAU
  return (u:number,v:number)=>{
    const a=u*TAU, b=(v-.5)*PI
    const x=Math.cos(a)*Math.cos(b), y=Math.sin(b), z=-Math.sin(a)*Math.cos(b)
    const run=x+.39*z, depth=z-.43*x
    const block=noise(seed,run+y*.46,depth-y*.37,.48)
    const seam=noise(seed+7,run+y*.21,depth+.11*y,.217)
    const pits=noise(seed+77,x-.48*y,z+y*.64,.091)
    const bedding=y+strike*x+inclination*z+.094*block+.038*seam
    const ledge=Math.sin(13.74*bedding+band+.24*seam)
    const edge=Math.tanh(ledge*3)
    const joint=Math.sin(8.22*run+band+1.73*y+1.18*seam+.21*pits)
    const cleft=Math.exp(-15*joint*joint)*clamp(.39+.8*block)
    const erosion=.139*block+.113*seam+.047*pits-.16*cleft
    const shelf=.049*edge+.029*Math.sin(28*bedding+band+.85*pits)
    const r=Math.pow(Math.max(.0,Math.cos(b)),.78)*(.941+erosion+shelf)
    const h=.672*y+.041*block+.046*seam+.027*pits-.026*edge
    return vec(Math.cos(a)*r+.074*y,h,-Math.sin(a)*r*.933+.043*y)
  }
}

function nodules(mesh:Mesh,rock:(u:number,v:number)=>Vec,seed:number,lod:number) {
  if(lod===2) return
  const rng=random(seed+63)
  for(let j=0;j<(lod?11:32);j++) {
    const u=rng(), v=.42+rng()*.439
    const p=rock(u,v)
    const n=unit(p)
    const x=unit(cross(n,vec(0,1,0))), y=cross(x,n)
    const r=.036+.142*rng()
    const phase=rng()*TAU
    mesh.patch(lod?7:13,lod?4:7,(a,b)=>{
      const t=TAU*a, pitch=(b-.5)*PI
      const rim=r*Math.cos(pitch)*(1+.266*Math.sin(3*t+phase)+.142*Math.sin(7*t+b*4))
      const face=madd(madd(p,x,rim*Math.cos(t)),y,rim*.67*Math.sin(t))
      return madd(face,n,r*(.59*Math.sin(pitch)-.19+.117*Math.cos(t*4+phase)*Math.cos(pitch)))
    },tint([.61,.514,.484],.68+.43*rng()),Mat.stone,{wrap:true})
  }
}

export function karst(lod:number,seed:number) {
  const rock=surface(seed)
  const mesh=new Mesh()
  const rows=[46,22,9][lod], cols=[80,34,14][lod]
  mesh.patch(cols,rows,rock,[.59,.524,.499],Mat.stone,{wrap:true})
  const a=mesh.vertices
  const point=(i:number,j:number)=>{
    const k=((i+cols)%cols+clamp(j,0,rows)*(cols+1))*STRIDE
    return vec(a[k],a[k+1],a[k+2])
  }
  for(let j=0;j<=rows;j++) for(let i=0;i<=cols;i++){
    const p=point(i,j)
    const mean=add(add(point(i-1,j),point(i+1,j)),add(point(i,j-1),point(i,j+1)))
    const delta=sub(scale(mean,.25),p)
    const cavity=delta.x*p.x+delta.y*p.y+delta.z*p.z
    const tone=clamp(.675+.435*j/rows-clamp(cavity*rows*.337,-.093,.52),.39,1.16)
    a[(i+j*(cols+1))*STRIDE+13]=tone
  }
  nodules(mesh,rock,seed,lod)
  encrust(mesh,rock,lod)
  return mesh.finish()
}
