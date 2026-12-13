import { length } from '../core/math.ts'
import type { Animal } from './behavior.ts'
import { species } from './species.ts'

export interface Stroke {
  beat:number
  bank:number
  effort:number
  breath:number
}
type Turn = (i:number,x:number,y:number,z:number)=>void

export function intake(a:Animal,time:number): Stroke {
  return {beat:a.beat,bank:a.bank,effort:length(a.velocity)/species.veil.speed,
    breath:a.phase+time*(.562+.074*a.tone)}
}

// A long downstroke runs from the shoulder to the outer foil. Both
// scoops open on the intake stroke. Successive soft rays trail the jaw.
export function sail(turn:Turn,{beat,bank,effort,breath}:Stroke,pitch:number) {
  const drive=Math.min(1,.61+.419*effort)
  const inhale=.5+.5*Math.sin(breath)
  turn(30,0,0,-.025-.049*inhale)
  for(let i=0;i<2;i++) {
    const side=1-2*i
    for(let j=0;j<7;j++){
      const t=j/6,phase=beat-1.946*t
      const arc=.157*drive*Math.sin(phase)+.023*Math.cos(phase*2+.65)
      const lift=(.031+arc)*(.82+.23*Math.cos(t*4.72))*(1.-bank*side)
      turn(1+i*10+j,-side*lift,-.013*side*Math.cos(phase),.036*drive*Math.cos(phase-.46))
    }
    turn(31+2*i,.061*side*Math.sin(breath),-.059*side*inhale,.039*Math.cos(breath))
    turn(32+2*i,-.053*side*Math.cos(breath-.26),.088*side*Math.sin(breath-.41),.048*Math.cos(breath-.76))
    for(let j=0;j<5;j++) for(let k=0;k<3;k++){
      const angle=beat*1.237-.831*k-.234*j+.154*side
      const fan=.051+.029*Math.sin(breath-.51*k)
      turn(35+15*i+3*j+k,side*fan*(.49+j*.171),side*.026*Math.cos(angle),.077*Math.sin(angle))
    }
  }
  for(let j=0;j<6;j++){
    const wave=beat*.86-j*.631
    turn(21+j,0,.056*Math.sin(wave)+bank*.45,.046*Math.cos(wave-.254)-pitch*(j<4?.24:0))
  }
}
