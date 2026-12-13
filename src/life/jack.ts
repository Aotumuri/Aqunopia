import { smooth } from '../core/math.ts'
import type { Stroke } from './sail.ts'
import joints from './jack.json' with {type:'json'}

type Turn = (i:number,x:number,y:number,z:number)=>void

// A stiff forebody leads a narrowing series of thrust joints. The
// caudal blade feathers into the return stroke. Paired fins brake on
// the outside of a bank and fold back towards the body in a sprint.
export function coast(turn:Turn,{beat,effort,bank,breath}:Stroke) {
  const drive=.32+.79*Math.min(1.28,effort)
  for(let i=0;i<joints.length;i++){
    const [,stride,lag,curve]=joints[i]
    const thrust=stride*Math.sin(beat-lag)*drive
    turn(i+1,i===6?.028*Math.cos(beat-3.79):0,thrust+bank*curve,0)
  }
  const spread=Math.max(.012,.255-.178*effort)
  const inhale=.5+.5*Math.cos(breath)
  for(let i=0;i<2;i++) {
    const s=1-2*i
    const stroke=beat*.5-.61+s*.36
    const brake=spread*(1.+.61*Math.sin(stroke))-s*bank*.372
    turn(10+i,s*(.056+.098*Math.cos(stroke)),s*brake,.068*Math.cos(stroke-.34))
    turn(12+i,s*.115*Math.cos(stroke),s*(.036+.063*Math.cos(stroke-.67)),0)
    turn(14+i,0,s*(.009+.059*inhale),0)
  }
  turn(16,0,0,-.004-.024*(1.+Math.cos(breath+1.73)))
}

// At sub-body detail a vertex follows the linearised skin. Sum each
// weighted lever arm once per mesh. The per-instance phase remains live.
export function strokeAt(x:number) {
  let sine=0,cosine=0,curve=0,start=.243
  for(const [pivot,stride,lag,bend] of joints) {
    if(x>=start) break
    const arm=(pivot-x)*smooth(start,pivot,x)
    sine+=arm*stride*Math.cos(lag)
    cosine-=arm*stride*Math.sin(lag)
    curve+=arm*bend
    start=pivot
  }
  return [sine,cosine,curve]
}
