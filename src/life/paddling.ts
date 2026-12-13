import { smooth, TAU } from '../core/math.ts'
import type { Stroke } from './sail.ts'

type Turn=(i:number,x:number,y:number,z:number)=>void

// Power, sweep beneath the chest, recovery, upstroke and the final
// feathering of the blade. Integrate phase with speed, not elapsed time.
export function flipperRate(speed:number,length:number) {
  return TAU*(.096+.389*Math.min(1.1,speed/length))
}

function reach(phase:number) {
  const t=phase-Math.floor(phase)
  const down=smooth(.0,.257,t)
  const back=smooth(.102,.36,t)
  const unfold=smooth(.367,.826,t)
  const up=smooth(.381,.932,t)
  const roll=smooth(.234,.48,t)-smooth(.892,1,t)
  return {lift:.656-1.63*(down-up),sweep:.251-.876*(back-unfold),
    twist:-.716+1.131*roll}
}

const folds=[.585,.236,.119,.06]
const rotations=[.169,.408,.294,.129]

export function paddling(turn:Turn,{beat,bank,effort,breath}:Stroke,pitch:number) {
  const cycle=beat/TAU
  const gaze=.092*Math.sin(.46*breath+.2*Math.sin(beat))
  turn(1,-.183*bank,-.426*bank+.412*gaze,.011+.032*Math.sin(breath)-pitch*.214)
  turn(2,-.329*bank,-.265*bank+gaze,.024+.032*Math.cos(.872*breath)-pitch*.29)
  turn(3,0,.192*bank+.067*Math.sin(beat-.079),-.043*Math.cos(beat-.336))
  const coast=smooth(.467,.887,Math.cos(.298*beat+.122))*(1-smooth(.84,1.38,effort))
  const drive=Math.min(1,.41+.56*effort)*(1.-.817*coast)
  for(let i=0;i<2;i++){
    const s=1-2*i
    const lag=s*(.0054*Math.cos(breath*.513)-.035*bank)
    const push=drive*(1.-.88*s*bank)
    for(let j=0;j<4;j++){
      const {lift,sweep,twist}=reach(cycle+lag-.028*j)
      const pull=folds[j]*push
      turn(10+4*i+j,-s*(lift*pull-.028*(1.-drive)),s*(sweep*pull-.073*coast),
        rotations[j]*(twist*push+.049*Math.cos(beat-.72*j)))
    }
    const rudder=.092*Math.cos(beat-.431)+pitch*.57
    turn(20+4*i,-s*.78*bank,bank*.54+s*.067*Math.sin(breath),rudder)
    turn(21+4*i,-s*.113*Math.cos(beat-.742),.341*bank,rudder*.79+.078*s*bank)
  }
}
