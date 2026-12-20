import { clamp } from '../core/math.ts'

export interface Exposure {
  from:number
  to:0|1
  start:number
  duration:number
  sheet?:boolean
  print?:'detail'|'index'|'section'
}

export function phase(t:number,begin:number,end:number) {
  return clamp((t-begin)/(end-begin))
}

export function exposureAt(seq:Exposure,now:number) {
  const {from,to,start,duration}=seq
  if(!duration || now>=start+duration) return to
  return from+(to-from)*clamp((now-start)/duration)
}

// Reverse from the exact illuminated length. Frequent gestures use a shorter
// sweep. Inputs are active for the whole opening and retire on close.
export function exposure(previous:Exposure,now:number,open:boolean,still:boolean):Exposure {
  const from=exposureAt(previous,now)
  const to=open?1:0
  const quick=now-previous.start<670
  const duration=still?0:Math.ceil(Math.abs(to-from)*(quick?(open?192:123):(open?425:245)))
  return {from,to,start:now,duration}
}

// The impulse divides round the local 45-degree bearing. The inner return
// reaches its controls just ahead of the outer branch.
export function arrival(angle:number,inner=false) {
  const distance=clamp(Math.abs(angle*4/Math.PI-1))
  return (inner?.242:.359)+distance*(inner?.292:.264)
}
