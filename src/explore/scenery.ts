import { clamp, lerp, look, madd, smooth, type Vec } from '../core/math.ts'
import { free, unobstructed, type WaterSpace } from '../world/solids.ts'
import type { Survey } from './survey.ts'

export interface Column { p: Vec, height: number, radius: number }

// Swimming through flexible foliage is allowed. For a long observation,
// keep the stems beside the line of travel instead of in front of the eye.
export function aisle(p: Vec, end: Vec, columns: Column[]) {
  const x=end.x-p.x,z=end.z-p.z
  const span=Math.max(.01,x*x+z*z)
  let overlap=0,side=0
  for(const {p:q,height,radius} of columns) {
    const t=((q.x-p.x)*x+(q.z-p.z)*z)/span
    if(t<0 || t>.93) continue
    const h=p.y+(end.y-p.y)*t-q.y
    if(h<-.7 || h>height+.72) continue
    const across=Math.abs((q.x-p.x)*z-(q.z-p.z)*x)/Math.sqrt(span)
    const close=1-smooth(.33,radius+.62,across)
    overlap+=close*(1-smooth(.47,.95,t))
    side=Math.max(side,smooth(radius,3+radius,across)*(1-smooth(5,10,across)))
  }
  return side*.44-1.68*Math.min(2,overlap)
}

// A short personal track distinguishes today's approach from the
// permanent chart. Remember the horizontal passage through a forest
// even when the last swim was a few metres higher in the canopy.
export function familiar(point:Vec,track:Vec[]) {
  let gap=26*26
  for(let i=0;i<track.length-1;i++) {
    const q=track[i]
    gap=Math.min(gap,(q.x-point.x)**2+(q.z-point.z)**2)
  }
  return 1-smooth(4,26,Math.sqrt(gap))
}

// Trace local contours. The middle of each candidate matters because a
// new composition will be selected before the whole segment is travelled.
export function scenicGoal(sea: WaterSpace,survey: Survey,p: Vec,yaw:number,time:number,columns:Column[],track:Vec[]=[]) {
  const start=sea.floor(p.x,p.z)
  const outer=smooth(31,72,-p.y)
  let best=-Infinity,goal
  for(let i=0;i<24;i++) {
    const a=yaw+(i%2?1:-1)*Math.ceil(i/2)*Math.PI/12+Math.sin(time*.093)*.174
    const end=madd(p,look(a),14+i%3*2)
    const mid=lerp(p,end,.47)
    const h=sea.floor(end.x,end.z),m=sea.floor(mid.x,mid.z)
    const lift=5.37+1.7*Math.sin(time*.071)+1.13*Math.sin(time*.183)
    const top=sea.surface-1.73
    end.y=clamp(Math.max(h+lift,m+3.4),p.y-4,Math.min(p.y+6,top))
    if(!free(sea,end,.61)) continue
    const clear=unobstructed(sea,p,end,.45)
    const relief=Math.abs(h-sea.floor(end.x+3.6*Math.cos(a),end.z+3.6*Math.sin(a)))
    const floor=(m+h)*.5
    const grade=clamp((floor-start)/9,-1,1)
    const space=Math.abs((end.y+p.y)*.5-m-lift)
    // Prefer nearby illuminated contours. At a drop, turn along the rim.
    // Retain a way out into open water on steep or enclosed terrain.
    let score=1.74*Math.cos(a-yaw)+(clear?2.1:0)+.54*smooth(.06,3,relief)
    score-=Math.min(2.3,space*.147)+Math.min(2,Math.max(0,-floor-42)*.057)
    score+=outer*(1.74*grade+.69*clamp((end.y-p.y)/5,-1,1))
    const beyond=madd(p,look(a),32)
    beyond.y=clamp(sea.floor(beyond.x,beyond.z)+lift,end.y-7,Math.min(top,end.y+8))
    score+=aisle(p,end,columns)+(survey.visited(end)?0:.94)
    score-=1.53*familiar(end,track)+1.08*familiar(beyond,track)
    score-=4.62*smooth(14,36,end.y-h)+2.47*smooth(14,36,(end.y+p.y)*.5-m)
    if(!survey.visited(beyond)) score+=.71
    if(score>best) { best=score; goal=end }
  }
  return goal
}
