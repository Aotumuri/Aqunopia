import { add, clamp, cross, madd, scale, PI, TAU, sub, tint, unit, vec, type Vec } from '../core/math.ts'
import { rings, sectors, surface } from '../world/limestone.ts'
import { random } from '../core/random.ts'
import { Mesh, Mat, STRIDE } from './mesh.ts'
import { encrust } from './encrusting.ts'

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
  const rows=rings[lod], cols=sectors[lod]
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
