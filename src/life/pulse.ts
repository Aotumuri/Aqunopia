import { TAU, clamp, smooth } from '../core/math.ts'

// A brief contraction, a slower elastic refill and a glide. The margin
// follows the inner ring. A nearby individual has an independent clock.
export function squeeze(angle:number) {
  const t=angle/TAU-Math.floor(angle/TAU)
  return smooth(0,.289,t)*(1-smooth(.289,.837,t))
}

export function drive(angle:number) {
  const push=Math.max(0,squeeze(angle+.175)-squeeze(angle-.175))
  const refill=Math.max(0,squeeze(angle-1.035)-squeeze(angle+.021))
  return .107+4.11*push+1.19*refill
}

export function pace(size:number,phase:number,danger:number) {
  return TAU*clamp(.437*Math.sqrt(.71/size)*(.92+.13*Math.cos(phase))+.128*danger,.29,.76)
}
