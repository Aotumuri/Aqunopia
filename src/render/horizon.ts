import { dot, vec, type Vec } from '../core/math.ts'
import { TILE } from '../world/ocean.ts'

// Include the most distant Voronoi corner, shear and chips. A thin slab
// can be rejected by the upper image plane even when a sphere around the
// tile intersects a downward-looking frustum.
const span=TILE*.5+15
export function iceVisible(offset:Vec,level:number,forward:Vec,right:Vec,up:Vec,sx:number,sy:number) {
  const y=offset.y+level-.135
  const point=vec(offset.x+TILE*.5,y,offset.z+TILE*.5)
  const top=forward.y+Math.abs(up.y)*sy+Math.abs(right.y)*sx
  if(top*99<y-.155) return false
  if(Math.hypot(Math.max(0,Math.abs(point.x)-span),y-.155,Math.max(0,Math.abs(point.z)-span))>99)
    return false
  const f=dot(point,forward)
  const reach=(x:number,v:number,z:number)=>span*(Math.abs(x)+Math.abs(z))+.155*Math.abs(v)
  if(f+reach(forward.x,forward.y,forward.z)<.052) return false
  function outside(axis:Vec,s:number,k:number) {
    return f*s+dot(point,axis)*k+reach(forward.x*s+k*axis.x,forward.y*s+k*axis.y,forward.z*s+k*axis.z)<0
  }
  return !(outside(right,sx,1) || outside(right,sx,-1) || outside(up,sy,1) || outside(up,sy,-1))
}
