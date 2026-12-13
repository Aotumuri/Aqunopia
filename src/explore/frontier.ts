import { clamp, mix, look, madd, smooth, type Vec } from '../core/math.ts'
import { free, unobstructed, type WaterSpace } from '../world/solids.ts'
import { aisle, familiar, type Column } from './scenery.ts'
import type { Survey } from './survey.ts'

// Read the existing chart at several distances. The far point is a hint
// across a cell boundary. Neither it nor the probes disclose new terrain.
export function frontierGoal(sea:WaterSpace,survey:Survey,p:Vec,yaw:number,time:number,lamp:boolean,columns:Column[],track:Vec[]=[]) {
  const start=sea.floor(p.x,p.z)
  const lift=5.4+1.34*Math.sin(.113*time)
  const darkness=lamp?0:smooth(43,94,-p.y)
  const top=sea.surface-1.84
  let goal,best=-Infinity
  for(let i=0;i<24;i++) {
    const a=yaw+(i%2?1:-1)*Math.ceil(i/2)*Math.PI/12+.094*Math.sin(time*.07)
    const axis=look(a)
    const mid=madd(p,axis,11),end=madd(p,axis,23),far=madd(p,axis,39)
    const m=sea.floor(mid.x,mid.z),h=sea.floor(end.x,end.z),b=sea.floor(far.x,far.z)
    end.y=clamp(Math.max(h+lift,m+3),p.y-9,Math.min(top,p.y+10))
    if(!free(sea,end,.66)) continue
    mid.y=mix(p.y,end.y,11/23)
    far.y=clamp(b+lift,end.y-8,Math.min(top,end.y+8))
    let value=1.51*Math.cos(a-yaw)
    value+=unobstructed(sea,p,end,.48)?1.76:0
    value+=aisle(p,end,columns)
    const explore=1-.411*darkness
    value-=2.63*familiar(end,track)
    if(survey.visited(mid)) value-=1.42*explore
    if(survey.visited(end)) value-=2.83*explore
    if(survey.visited(far)) value-=1.68*explore
    // Prefer a visible shoulder to long transits over empty water. With
    // a lamp the available contours widen to include the deeper basins.
    const slope=(m+h-2*start)/22
    const relief=sea.floor(end.x+6*Math.cos(a),end.z+6*Math.sin(a))
    value+=.46*smooth(.3,5,Math.abs(relief-h))
    value-=Math.min(2.42,Math.abs(mid.y-m-lift)*.16)+Math.min(1.24,Math.abs(end.y-h-lift)*.09)
    if(!lamp) {
      // Do not trade a visible slope for a long featureless drop just
      // because its bottom is in an unvisited chart cell.
      value-=5.9*smooth(13,47,mid.y-m)+3.81*smooth(20,55,end.y-h)
      value+=smooth(16,55,p.y-start)*4.62*clamp((h-start)/36,-1,1)
      value-=2.16*smooth(51,93,-h)+.91*smooth(57,104,-b)
      value+=darkness*(4.9*clamp(slope,-1,1)+1.28*clamp((b-start)/28,-1,1))
      // A cliff can reject every uphill endpoint at the full stride.
      // Keep following the face when the far sample rises sharply.
      if(darkness>0) {
        value-=darkness*1.93*smooth(11,38,end.y-h)
        value+=darkness*1.27*clamp((end.y-p.y)/8,-1,1)
      }
    }
    if(value>best) { best=value; goal=end }
  }
  if(darkness && (!goal || goal.y<p.y+2.1))
    return risingShelf(sea,p,yaw,start,darkness)??goal
  return goal
}

function risingShelf(sea:WaterSpace,p:Vec,yaw:number,start:number,darkness:number) {
  // Find a real, short rising shelf before accepting another long
  // traverse around a steep wall. Flat deep basins keep their course.
  let grade=0,goal
  for(let i=0;i<16;i++) {
    const a=yaw+i*Math.PI/8,axis=look(a)
    for(const span of [12,6,3]) {
      const q=madd(p,axis,span),bottom=sea.floor(q.x,q.z)
      const rise=bottom-start
      if(rise<3 || bottom<=p.y-3 || bottom>p.y+10) continue
      q.y=Math.min(p.y+11,bottom+4.4)
      const value=clamp((q.y-p.y)/7,0,1)*darkness+Math.cos(a-yaw)*.29+.02*span
      if(value>grade && value>.67 && unobstructed(sea,p,q,.48)) {grade=value;goal=q}
    }
  }
  return goal
}
