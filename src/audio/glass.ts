import { TAU } from '../core/math.ts'
import { random } from '../core/random.ts'
import type { Exposure } from '../ui/sequence.ts'

// A water-loaded strike, two spreading filaments and the damped return.
// Each entry describes the resting frequency, initial bend, decay in seconds,
// peak, width and amount of grain. Render once on audio consent.
const shapes={
  strike:[227,-.31,.24,.061,.11,.4],
  limb:  [519,-.18,.34,.044,.76,.71],
  seam:  [681,.013,.265,.031,.52,.36],
  glint: [1360,.007,.19,.022,.53,.43],
  slip:  [480,.33,.24,.043,.68,.75],
  lock:  [168,.17,.17,.06,.19,.41],
} as const
export type Shape=keyof typeof shapes
interface Note {
  shape:Shape
  at:number
  level:number
}

export function score(s:Exposure):Note[] {
  const {duration,from,to}=s
  if(from===to) return []
  if(s.print) {
    const mark=s.print==='detail',back=s.print==='index'
    const first:Note={shape:mark?'strike':back?'slip':'seam',at:0,
      level:(mark?.4:back?.46:.45)*(duration && duration<110?.7:1)}
    if(!duration || s.print==='section' || duration<110) return [first]
    return [first,{shape:mark?'glint':'lock',at:duration*(mark?.58:.74),level:mark?.69:.32}]
  }
  if(!duration) return [{shape:to?'strike':'lock',at:0,level:.5}]
  if(duration<32) return []
  const quick=duration<(to?240:150)
  const notes:Note[]=[]
  function at(phase:number,shape:Shape,level=1) {
    const t=(phase-from)/(to-from)
    if(t>=0 && t<=1) notes.push({shape,at:t*duration,level:level*(quick?.6:1)})
  }
  if(to) {
    if(!quick) at(0,'strike')
    at(.187,'limb',quick?.74:1)
    at(.614,'seam')
    if(!quick) at(.82,'glint')
  } else {
    at(1,'slip')
    if(!quick) at(.6,'limb',.44)
    at(.12,'lock',quick?.53:1)
  }
  return notes
}

export function glass(shape:Shape,rate:number,side:-1|1) {
  const [hz,bend,length,gain,width,grain]=shapes[shape]
  const noise=random(hz+side)
  const result=new Float32Array(Math.ceil(rate*length))
  const fall=shape==='slip' || shape==='lock'
  const travel=shape==='limb' || shape==='slip'
  const heavy=shape==='strike' || shape==='lock'
  const sweep=travel?.074:heavy?.028:.04
  const rateOfDecay=travel?1.4:heavy?3.5:2.4
  const attack=travel?.033:heavy?.003:.015
  let last=0,prev=0,air=0,pressure=0
  const radius=Math.exp(-TAU*(travel?72:43)/rate)
  for(let i=0;i<result.length;i++) {
    const t=i/rate,u=t/length
    const spread=width*(fall?1-u:u)
    const pitch=hz*(1+side*.019*spread)
    const phase=TAU*pitch*(t+sweep*bend*(1-Math.exp(-t/sweep)))
    const hzNow=pitch*(1+bend*Math.exp(-t/sweep))
    const a=TAU*hzNow/rate
    const white=noise()-.5
    // Excite the moving resonance with a narrow band of turbulent water.
    const wave=white+2*radius*Math.cos(a)*last-radius**2*prev
    const ribbon=(wave-prev)*Math.sqrt(1-radius)
    prev=last
    last=wave
    air+=(white-air)*(1-Math.exp(-TAU*(3350-2620*u)/rate))
    pressure+=(air-pressure)*(1-Math.exp(-TAU*430/rate))
    const halo=.34*Math.sin(2.19*phase+.23*side)+.15*Math.sin(3.747*phase)
    const ring=.6*Math.sin(phase)+.38*Math.sin(1.016*phase)+halo*(1-u)**3
    const tone=ring*(heavy?.97:travel?.14:.41)+.09*Math.sin(phase*(heavy?6.053:1.508))
      +.065*Math.sin(phase*(heavy?3.997:3.04))
    const wet=grain*(ribbon+.75*(air-pressure))*(1+.12*Math.cos(phase))
    const envelope=(1-Math.exp(-t/attack))*Math.exp(-rateOfDecay*u)*(1-u**4)
    result[i]=(tone+wet)*gain*envelope
  }
  result[result.length-1]=0
  return result
}

export function instruments(ctx:AudioContext) {
  // The highest partial is below 5.3 kHz. A fixed source rate keeps the
  // timbre stable and bounds setup work even on high-rate devices.
  const rate=24000
  const samples=new Map<Shape,AudioBuffer>()
  for(const shape of Object.keys(shapes) as Shape[]) {
    const left=glass(shape,rate,-1)
    const buffer=ctx.createBuffer(2,left.length,rate)
    buffer.copyToChannel(left,0)
    buffer.copyToChannel(glass(shape,rate,1),1)
    samples.set(shape,buffer)
  }
  return samples
}
