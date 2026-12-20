import { clamp } from '../core/math.ts'

export interface Exposure {
  from:number
  to:0|1
  start:number
  duration:number
  sheet?:boolean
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

// Fronts start at the two horizontal extremities and meet on the meridian.
export function arrival(angle:number) {
  return .285+.305*Math.asin(Math.abs(Math.sin(angle)))/(Math.PI*.5)
}
