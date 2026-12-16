import { smooth, TAU } from '../core/math.ts'
import type { Stroke } from './sail.ts'

type Turn = (i:number,x:number,y:number,z:number)=>void
const wrasse=[.158,.053,-.047,-.145,-.241,-.313,-.363]
const chromis=[.228,.134,.042,-.032,-.113,-.182,-.237]
const stride=[.006,.018,.045,.079,.113,.139,.132]
const lag=[.32,.84,1.26,1.81,2.37,2.99,4.23]
const bend=[.135,.156,.171,.179,.162,.114,.069]

// Pectoral propulsion at low speed. The tail takes a growing share
// as a startled fish accelerates away from the reef.
export function thrust(effort:number,small:boolean) {
  return (small?.319:.221)+.102*effort+.669*smooth(1.01,1.54,effort)
}

export function finRate(speed:number,size:number,small:boolean) {
  return TAU*(small?Math.min(6.73,1.47+1.26*speed/size):Math.min(3.83,.79+.81*speed/size))
}

export function flap(turn:Turn,{beat,effort,bank,breath}:Stroke,small:boolean) {
  const stroke=thrust(effort,small)
  for(let i=0;i<7;i++) {
    const yaw=stride[i]*stroke*Math.sin(beat-lag[i])+bend[i]*bank
    turn(1+i,i===6?.021*Math.cos(beat-lag[i]):0,yaw,0)
  }
  const lift=(.73+.282*effort)*(1.-.59*smooth(1.03,1.53,effort))
  const air=.5+.5*Math.cos(breath)
  for(let i=0;i<2;i++) {
    const s=1-2*i
    const phase=beat+s*(small?.123:.041)-s*bank*.482
    const power=lift*(1.-s*bank*.517)
    const down=Math.sin(phase)
    const abduction=.203+.134*Math.cos(phase+.436)-s*bank*.231
    turn(10+i,s*(.101+power*.441*down),s*abduction,power*(.074+.272*down))
    // A delayed roll twists the tip against the web. These are siblings
    // under the same shoulder joint. The leading edge recovers first.
    turn(17+i,s*.236*power*Math.sin(phase-.741),s*.073*Math.cos(phase-.87),.093*power*Math.sin(phase-.621))
    turn(19+i,s*.279*power*Math.sin(phase-1.29),s*.126*Math.cos(phase-1.52),.037*power*Math.sin(phase-1.27))
    turn(12+i,s*.145*Math.sin(phase-.52),s*(.051+.081*Math.cos(phase)),.031*Math.cos(phase))
    turn(14+i,0,s*(.014+.059*air),0)
  }
  turn(16,0,0,-.005-(small?.042:.029)*(1.+Math.cos(breath+1.839)))
}

// Integrate the body-length lever arms once for the distant school.
// Individual instances still use their live roll and stroke.
export function flexAt(x:number,small:boolean) {
  const joints=small?chromis:wrasse
  let sine=0,cosine=0,bank=0,start=small?.291:.222
  for(let i=0;i<7 && x<start;i++) {
    const arm=(joints[i]-x)*smooth(start,joints[i],x)
    const scale=arm*stride[i]
    sine+=scale*Math.cos(lag[i])
    cosine-=scale*Math.sin(lag[i])
    bank+=arm*bend[i]
    start=joints[i]
  }
  return [sine,cosine,bank]
}
