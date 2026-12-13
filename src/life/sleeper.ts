import { clamp, dist2, heading, inclination, length, look, madd, scale, unit, TAU, type Vec } from '../core/math.ts'
import type { Animal } from './behavior.ts'
import type { Stroke } from './sail.ts'

type Turn=(joint:number,x:number,y:number,z:number)=>void

// The quiet reference cruise is about one complete wave every 6.7 seconds.
export function tailRate(speed:number) {
  return TAU*(.031+.119*speed/.34)
}

export function cruise(a:Animal,target:Vec,dt:number) {
  const yaw=heading(a.velocity),pitch=inclination(a.velocity)
  const arc=heading(target)-yaw
  const prior=length(a.velocity)
  const turn=clamp(Math.atan2(Math.sin(arc),Math.cos(arc)),-.216*dt,.216*dt)
  const rise=clamp(clamp(inclination(target),-.376,.376)-pitch,-.119*dt,.119*dt)
  const speed=clamp(clamp(length(target),.143,.691),prior-.112*dt,prior+.084*dt)
  return scale(look(yaw+turn,pitch+rise),speed)
}

// Contact is measured at the ventral jaw, never across the trunk.
export function feeding(a:Animal,prey:Animal) {
  const mouth=madd(a.p,unit(a.velocity),.419*a.size)
  mouth.y-=.044*a.size
  return dist2(mouth,prey.p)<(.063*a.size+prey.radius)**2
}

export function breathe(a:Animal,time:number):Stroke {
  return {beat:a.beat,bank:a.bank,effort:length(a.velocity)/.34,
    breath:a.phase+time*(1.173+.21*a.tone)}
}

export function sweepTail(turn:Turn,{beat,bank,effort,breath}:Stroke,pitch:number) {
  const drive=.37+.652*Math.min(1.38,effort)
  // Almost rigid skull and shoulder. Propagate a wave through the
  // flexible caudal peduncle and into the longer upper lobe.
  for(let i=1;i<=12;i++) {
    const trail=i/12
    const amplitude=.0097+.127*trail**2
    const arc=amplitude*drive*Math.sin(beat-i*.413)
    turn(i,0,arc+bank*(.29+.72*trail),.011*trail*Math.cos(beat-i*.334))
  }
  const inhale=.5+.5*Math.sin(breath)
  turn(16,0,0,-.014-.039*inhale)
  for(let i=0;i<2;i++){
    const side=1-2*i
    const roll=side*(.029*Math.cos(beat+side*.26)-.31*pitch)-bank*1.341
    turn(20+i,roll,-side*.032*Math.sin(beat-.3),.039*Math.cos(beat+.17))
    turn(22+i,-.04*side*Math.sin(beat-.69),.028*side*Math.cos(beat),0)
    for(let j=0;j<5;j++){
      const pulse=.5+.5*Math.sin(breath-.79-j*.164)
      turn(31+i*10+j,0,side*(.031+.114*pulse),0)
    }
  }
}
