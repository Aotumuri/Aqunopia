import { clamp, mix, look, madd, smooth, type Vec } from '../core/math.ts'
import { free, unobstructed, type WaterSpace } from '../world/solids.ts'
import { aisle, type Column } from './scenery.ts'
import type { Survey } from './survey.ts'

// Read the existing chart at several distances. The far point is a hint
// across a cell boundary. Neither it nor the probes disclose new terrain.
export function frontierGoal(sea:WaterSpace,survey:Survey,p:Vec,yaw:number,time:number,lamp:boolean,columns:Column[]) {
  const start=sea.floor(p.x,p.z)
  const lift=5.4+1.34*Math.sin(.113*time)
  const darkness=lamp?0:smooth(56,109,-p.y)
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
    if(survey.visited(mid)) value-=1.42
    if(survey.visited(end)) value-=2.83
    if(survey.visited(far)) value-=1.68
    // Prefer a visible shoulder to long transits over empty water. With
    // a lamp the available contours widen to include the deeper basins.
    const slope=(m+h-2*start)/22
    const relief=sea.floor(end.x+6*Math.cos(a),end.z+6*Math.sin(a))
    value+=.46*smooth(.3,5,Math.abs(relief-h))
    value-=Math.min(2.42,Math.abs(mid.y-m-lift)*.16)+Math.min(1.24,Math.abs(end.y-h-lift)*.09)
    if(!lamp) {
      value-=1.18*smooth(58,105,-h)+.41*smooth(62,118,-b)
      value+=darkness*(3.65*clamp(slope,-1,1)+.6*clamp((b-start)/28,-1,1))
    }
    if(value>best) { best=value; goal=end }
  }
  return goal
}
