import { add, clamp, scale, sub, tint, vec } from '../core/math.ts'
import { nodules, rings, sectors, surface } from '../world/limestone.ts'
import { Mesh, Mat, STRIDE } from './mesh.ts'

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
    const tone=clamp(.689+.417*j/rows-clamp(cavity*rows*.205,-.096,.406),.43,1.127)
    a[(i+j*(cols+1))*STRIDE+13]=tone
  }
  for(const {cols,rows,shape,light} of nodules(rock,seed,lod))
    mesh.patch(cols,rows,shape,tint([.61,.514,.484],light),Mat.stone,{wrap:true})
  return mesh.finish()
}
