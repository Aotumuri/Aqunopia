import { lerp, tint, vec, type Color, type Vec } from '../core/math.ts'
import { Mat, Mesh } from './mesh.ts'
import { pipe } from './shapes.ts'
import { sprigs, stems } from './sprigs.ts'

// These branches stay attached to the same arc as the captured colony.
// Contract the ends slightly to allow for thicker unresolved twigs.
function point(data:number[],i:number) {
  return vec(data[i]*.00942,.018+data[i+1]*.00942,data[i+2]*.00942)
}

export function plume(level:number) {
  const mesh=new Mesh()
  const stemsInUse:Vec[][]=[]
  const color:Color=[.433,.069,.078]
  const sides=[6,4,3][level],thickness=[1,1.177,1.463][level]
  const opts={light:(_u:number,v:number)=>.619+.384*v}
  for(let i=0;i<stems.length;i+=21) {
    const pts=[vec(0,-.018,0)]
    for(let j=i;j<i+21;j+=3) pts.push(point(stems,j))
    const r=pts.map((_,j)=>thickness*(.024-.0023*j))
    pipe(mesh,pts,r,color,Mat.coral,sides,opts)
    stemsInUse.push(pts)
  }
  for(let i=0;i<sprigs.length;i+=8) {
    if(level===2 && i%16) continue
    const path=stemsInUse[sprigs[i]]
    const t=sprigs[i+1]*7/255,j=Math.min(6,Math.floor(t))
    const start=lerp(path[j],path[j+1],t-j)
    const mid=point(sprigs,i+2),tip=point(sprigs,i+5)
    const points=level?[start,tip]:[start,mid,tip]
    const sizes=level?[.019,.007]:[.014,.009,.0034]
    pipe(mesh,points,sizes,tint(color,.91+.221*tip.y),Mat.coral,sides,opts)
  }
  return mesh.finish()
}
