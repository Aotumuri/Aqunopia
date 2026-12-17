import { STRIDE } from '../geometry/mesh.ts'
import { STEP } from './ground.ts'
import { TILE, type Bed } from './ocean.ts'
import type { Panel } from './pavement.ts'

const edge=TILE/STEP

// A hard lip may cross a fold in the original mesh. Bound how far its
// supporting plane rises above the surveyed bed anywhere under the lip.
// On each clipped triangle the maximum occurs at a corner, possibly
// where the diagonal intersects an edge of the footprint.
export function overhang(base:Panel,bed:Bed,x:number,z:number,h:number,dx:number,dz:number,r:number) {
  const left=(x-r)/STEP,right=(x+r)/STEP,front=(z-r)/STEP,back=(z+r)/STEP
  let above=0
  function drop(i:number,j:number) {
    const u=base.u/STEP+i,v=base.w/STEP+j
    const y=u>=0 && v>=0 && u<=edge && v<=edge
      ? base.vertices[(v*(edge+1)+u)*STRIDE+1]
      : Math.fround(bed(base.x+i*STEP,base.z+j*STEP))
    return h+dx*(i*STEP-x)+dz*(j*STEP-z)-y
  }
  for(let b=Math.floor(front);b<back;b++) for(let a=Math.floor(left);a<right;a++) {
    const h0=drop(a,b),h1=drop(a+1,b),h2=drop(a,b+1),h3=drop(a+1,b+1)
    if(Math.max(h0,h1,h2,h3)<=above) continue
    const i=Math.max(0,left-a),j=Math.max(0,front-b)
    const u=Math.min(1,right-a),v=Math.min(1,back-b)
    const value=(s:number,t:number)=>h0+(h1-h0)*s+(h2-h0)*t+(h0+h3-h1-h2)*Math.min(s,t)
    above=Math.max(above,value(i,j),value(i,v),value(u,j),value(u,v))
    const low=Math.max(i,j),high=Math.min(u,v)
    if(low<high) above=Math.max(above,h0+(h3-h0)*(h0<h3?high:low))
  }
  return above
}
