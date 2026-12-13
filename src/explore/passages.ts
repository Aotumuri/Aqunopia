import { clamp, look, madd, smooth, type Vec } from '../core/math.ts'
import type { WaterSpace } from '../world/solids.ts'
import type { Survey } from './survey.ts'
import { familiar } from './scenery.ts'

// Prefer an open edge of the chart to another depth layer in the
// middle of a familiar shoal. A crossing is rare so sample neighbours
// only for plausible banks. Treat vertical shifts locally.
function surroundings(survey:Survey,p:Vec) {
  let known=0
  for(const x of [-24,0,24]) for(const z of [-24,0,24]) {
    const q={x:p.x+x,y:p.y,z:p.z+z}
    if(survey.visited(q) || survey.visited({...q,y:q.y-24}) ||
      survey.visited({...q,y:q.y+24})) known++
  }
  return known
}

// If several consecutive headings have returned to the same shelf,
// look for another bank across a short strait. This is only a bearing.
// Check collisions locally and never write a visit from a terrain query.
export function nextBank(sea:WaterSpace,survey:Survey,track:Vec[],yaw:number,scenic=false) {
  if(track.length<18) return
  const prior=track.slice(0,-6)
  if(track.slice(-4).some(p=>familiar(p,prior)<.2) &&
    track.slice(-4).some(p=>surroundings(survey,p)<6)) return
  const p=track.at(-1)!
  let best=-Infinity,goal
  for(let i=0;i<24;i++) {
    const angle=i*Math.PI/12,dir=look(yaw+angle)
    let gap=0
    for(let j=1;j<=(scenic?10:17);j++) {
      const q=madd(p,dir,j*24)
      const h=sea.floor(q.x,q.z)
      gap+=smooth(55,119,-h)
      if(j<4 || h< -69 || (scenic && gap>1.48) || familiar(q,track)>.04) continue
      q.y=Math.min(sea.surface-2.9,h+5.8)
      if(survey.visited(q)) continue
      const known=surroundings(survey,q)
      const quality=.89*Math.cos(angle)-.29*gap-.112*j-.78*smooth(23,69,-h)-.59*known
      if(quality>best) { best=quality;goal=q }
    }
  }
  return goal
}

export class Crossing {
  private until=0
  private rest=0
  private bank?:Vec

  seek(sea:WaterSpace,survey:Survey,track:Vec[],yaw:number,time:number,pace:number,scenic=false) {
    const p=track.at(-1)!
    if(!this.bank && time>this.rest) {
      this.bank=nextBank(sea,survey,track,yaw,scenic)
      this.rest=time+31
      if(this.bank) this.until=time+1.45*Math.hypot(p.x-this.bank.x,p.z-this.bank.z)/pace
    }
    const q=this.bank
    if(!q) return
    const span=Math.hypot(p.x-q.x,p.z-q.z)
    if(time>this.until || span<20) {
      this.bank=undefined
      this.rest=time+108
      return
    }
    const next=madd(p,{x:(q.x-p.x)/span,y:0,z:(q.z-p.z)/span},21)
    const h=sea.floor(next.x,next.z)
    // Travel in lit water, then recover the contour at the other end.
    next.y=clamp(Math.max(h+6,(p.y+q.y)*.5),p.y-6,Math.min(sea.surface-2,p.y+9))
    return next
  }
}
