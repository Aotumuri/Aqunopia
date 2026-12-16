import { TAU, type Color } from '../core/math.ts'
import { Mat, Mesh } from './mesh.ts'
import { deposits, inclines, pivot } from './outlines.ts'
import { polar } from './shapes.ts'

const colors:Color[]=[[.714,.654,.569],[.721,.56,.524],[.689,.614,.539]]
const rows=[inclines.map((_,i)=>i),[0,1,2,4,5,6,8,9],[0,2,4,6,9]]

// Farthest intersection on each bearing. Use the same buried core
// before the model arrives and in the low-cost distant shadow pass.
export function carbonate(lod:number,seed:number) {
  const mesh=new Mesh(),rings=rows[lod],table=deposits[seed]
  const count=table[0].length
  mesh.patch(lod===2?count/2:count,rings.length-1,(u,v)=>{
    const row=rings[Math.round(v*(rings.length-1))]
    const angle=inclines[row],r=table[row][Math.round(u*count)%count]*.001
    return polar(u*TAU,r*Math.cos(angle),pivot+r*Math.sin(angle))
  },colors[seed%3],Mat.carbonate,{wrap:true,light:(_u,v)=>.221+.827*v})
  return mesh.finish()
}
