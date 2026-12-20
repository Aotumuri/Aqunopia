import { clamp, radians, turn, wrap } from '../core/math.ts'
import { MAX, MIN } from '../explore/motion.ts'

export const cardinal = ['N','NE','E','SE','S','SW','W','NW']
export function degree(yaw:number) {
  return (Math.round(wrap(yaw/radians,360))%360).toString().padStart(3,'0')+'°'
}

// A short section of an angular scale projected on the inside of a cylinder.
export function azimuth(difference:number, width:number) {
  const angle=clamp(difference,-1,1)
  const u=Math.sin(angle*.82)/Math.sin(.82)
  return {x:width*(.5+.482*u),sag:12*(1-u*u)}
}

export function courseMark(yaw:number,goal:number,width:number) {
  const difference=turn(yaw,goal)
  return {...azimuth(difference,width),side:Math.abs(difference)>1?Math.sign(difference):0}
}

// The control changes the logarithm of the stored cruise speed by a fixed step.
export function cruiseFraction(value:number) {
  return clamp(Math.log(value/MIN)/Math.log(MAX/MIN))
}
