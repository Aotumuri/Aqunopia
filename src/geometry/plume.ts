import { lerp, tint, vec, type Color, type Vec } from '../core/math.ts'
import { Mat, Mesh } from './mesh.ts'
import { pipe } from './shapes.ts'
import { buds, sprigs, stems, twigs } from './sprigs.ts'

// The temporary skeleton grows from the same parent axes as the GLB.
// Interpolate the insertion on the already reduced parent. This avoids
// detached twigs after either path has been quantized.
function junction(path:Vec[],station:number) {
  const t=station*(path.length-1)/255,i=Math.min(path.length-2,Math.floor(t))
  return lerp(path[i],path[i+1],t-i)
}

const levels=[stems,sprigs,twigs,buds]
const steps=[14,4,2,1]

function point(row:number[],i:number,level:number) {
  // Leave room in the solid for polygonal tips even at maximum sway.
  const k=[.9988,.995,.9925][level]*.001
  return vec(row[i]*k,row[i+1]*k,row[i+2]*k)
}

export function plume(level:number) {
  const mesh=new Mesh()
  const color:Color=[.542,.222,.217]
  const sides=[6,4,3][level]
  const opts={light:(_u:number,v:number)=>.838+.245*v}
  pipe(mesh,[vec(0,-.032,0),vec(),vec(0,.09,0)],[.052,.064,.021],color,Mat.plume,sides,opts)
  let parents:Vec[][]=[]
  for(let rank=0;rank<4-level;rank++) {
    const rows=levels[rank],next:Vec[][]=[]
    const step=(rank?3:1)+steps[rank]*3
    const skip=level===0?1:rank===0?2:steps[rank]
    for(let i=0;i<rows.length;i+=step) {
      if(level && rank===3-level && i/step%2) continue
      const root=rank?junction(parents[rows[i]],rows[i+1]):vec(0,.035,.007)
      const path=[root]
      const start=rank?i+2:i
      for(let j=start+1+(skip-1)*3;j<i+step;j+=3*skip) path.push(point(rows,j,level))
      next.push(path)
      const end=path[path.length-1]
      const radius=rows[start]*.0001
      const tip=rank?.00319:.0039
      const widths=path.map((_,j)=>{
        const s=j/(path.length-1)
        const swell=1+.114*Math.sin(37*end.y+j*1.49)
        return [1,1.28,1.61][level]*swell*(radius*(1-s)**1.23+tip*s)
      })
      const pigment=tint(color,.89+.227*end.y+rank*.125)
      pipe(mesh,path,widths,pigment,Mat.plume,rank<2?sides:4,opts)
    }
    parents=next
  }
  return mesh.finish()
}
