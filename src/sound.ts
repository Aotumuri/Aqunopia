import { Projector } from './audio/projector.ts'
import type { Exposure } from './ui/sequence.ts'
import { clamp, distance, dot, look, sub, TAU, type Vec } from './core/math.ts'
import { random } from './core/random.ts'
import type { SoundPoint } from './explore/layer.ts'
import type { Animal } from './life/behavior.ts'
import { encounter } from './life/encounters.ts'
import type { Options } from './state/session.ts'
import { sky, type Habitat } from './world/ocean.ts'

export type AudioMode='explore'|'read'|'pause'|'silent'

export function balance(o:Options,mode:AudioMode) {
  const volume=o.sound && mode!=='silent'?o.volume:0
  const world=mode==='explore'?volume:0
  const sea=o.water?(mode==='read'?volume*.32:world):0
  return {sea,world,cues:o.cues?volume:0,awake:sea>0 || world>0}
}

interface Tone {
  oscillator: OscillatorNode
  level: GainNode
  pan: StereoPannerNode
}
interface Frame {
  p: Vec
  yaw: number
  time: number
  water: Habitat
  velocity: number
  animals: Animal[]
  sounds: SoundPoint[]
}

function level(context: AudioContext, out: AudioNode) {
  const gain = context.createGain()
  gain.gain.value=0
  gain.connect(out)
  return gain
}
function voice(ctx: AudioContext,out: AudioNode, wave: OscillatorType): Tone {
  const pan=ctx.createStereoPanner()
  pan.connect(out)
  const g=level(ctx,pan)
  const oscillator=ctx.createOscillator()
  oscillator.type=wave
  oscillator.connect(g)
  oscillator.start()
  return {oscillator,level:g,pan}
}

function turbulence(ctx: AudioContext,out: AudioNode) {
  const frames = ctx.sampleRate*9
  const buffer = ctx.createBuffer(2,frames,ctx.sampleRate)
  const rng = random(8293)
  for (let channel=0;channel<2;channel++) {
    const data = buffer.getChannelData(channel)
    let previous = 0
    for(let i=0;i<frames;i++) {
      previous = .967*previous+.063*(rng()-.5)
      data[i] = previous+(.5-rng())*.037
    }
  }
  const filter=ctx.createBiquadFilter()
  filter.type='lowpass'
  filter.Q.value=.61
  const noise=ctx.createBufferSource()
  noise.buffer=buffer
  noise.loop=true
  noise.connect(filter)
  filter.connect(out)
  noise.start()
  return filter
}

export class Soundscape {
  ctx: AudioContext
  master: GainNode
  water: GainNode
  filter: BiquadFilterNode
  music: Tone[]
  voices: Tone[]
  nearby: Tone[]
  private projector:Projector
  private awake?:boolean
  private activation=0
  private ambient=false
  private pressure=.48

  // Construct only in direct response to a sound control.
  constructor() {
    const ctx = this.ctx = new AudioContext()
    this.projector=new Projector(ctx,()=>{ if(!this.ambient) void this.active(false) })
    const ocean=ctx.createGain()
    ocean.connect(ctx.destination)
    this.master = level(ctx,ocean)
    this.water = level(ctx,ocean)
    this.filter = turbulence(ctx,this.water)
    this.music = Array.from({length:5},()=>voice(ctx,this.master,'sine'))
    this.voices = Array.from({length:3},()=>voice(ctx,this.master,'sine'))
    this.nearby = Array.from({length:4},()=>voice(ctx,this.master,'triangle'))
  }

  private async active(allowed:boolean) {
    if(this.awake===allowed) return
    this.awake=allowed
    const turn=++this.activation
    try {
      if(allowed) await this.ctx.resume()
      else {
        this.silence()
        await this.ctx.suspend()
      }
    } catch(error) {
      // An old denial must not cancel a newer gesture. Leave the next
      // explicit attempt free to resume and discard any unheard cue.
      if(turn!==this.activation) return
      this.awake=undefined
      if(!allowed) return
      this.silence()
      this.projector.level(0)
      throw error
    }
  }

  private silence() {
    const now=this.ctx.currentTime
    for(const {gain} of [this.master,this.water]) {
      gain.cancelScheduledValues(now)
      gain.setValueAtTime(0,now)
    }
  }

  // Keep the nearby water moving quietly under a reading. Do not leave a
  // frozen animal call, music chord or machine tone playing during a dialog.
  async listen(options:Options,mode:AudioMode,seq?:Exposure|null) {
    const {projector,ctx}=this
    const mix=balance(options,mode)
    projector.level(mix.cues)
    if(mix.cues && seq) projector.play(seq)
    if(seq===null) projector.cancel()
    this.ambient=mix.awake
    const audible=this.ambient || projector.playing
    const now=ctx.currentTime
    if(audible) {
      this.master.gain.setTargetAtTime(mix.world,now,.046)
      this.water.gain.setTargetAtTime(this.pressure*mix.sea,now,.063)
    }
    await this.active(audible)
  }

  update(f: Frame, options: Options) {
    const {ctx} = this
    const {time,p,water} = f
    const now = ctx.currentTime
    const set = (param: AudioParam, value: number, ramp = .18) => param.setTargetAtTime(value,now,ramp)
    const depth = -p.y, shallow = Math.exp(-depth*.018)
    this.pressure=.48+.23*water.silt+f.velocity*.024
    set(this.water.gain,options.water?this.pressure*options.volume:0)
    set(this.filter.frequency,125+shallow*420+water.heat*287+f.velocity*42+39*Math.cos(time*.19))
    const side = look(f.yaw+Math.PI/2)
    const balance = (q:Vec) => clamp(dot(sub(q,p),side)/14,-.89,.89)
    const sun = sky(time).daylight, base = (water.cold>.48?65.406:water.forest>.31?73.416:82.407)
    const intervals = depth>120 ? [.5,1,1.5,2.25,3.56] : [1,1.5,2,2.52,3.75]
    this.music.forEach((v,i)=>{
      const swell = Math.max(0,Math.sin((time/38+i*1.647)*(.65+i*.34)))**2
      const volume = (.022+.013*sun)*swell/(1+i*.44)
      set(v.level.gain,options.score ? volume : 0,.84)
      set(v.oscillator.frequency,base*intervals[i]*(1+.0014*Math.cos(time*.199+i)),1.4)
      set(v.pan.pan,.46*Math.cos(time*.021+i*1.6))
    })
    const singers = f.animals.filter(a => a.kind==='whale'||a.kind==='veil'||a.kind==='jack')
      .sort((a,b)=>distance(p,a.p)-distance(p,b.p))
    this.voices.forEach((v,i)=>{
      const a = singers[i]
      if(!options.voices || !a) { set(v.level.gain,0); return }
      const small = a.size<2
      const call = Math.cos(time*(small?.56:.184)+a.phase)
      const range=distance(a.p,p)
      const gain = Math.max(0,call)**(small?38:7)*Math.exp(-range/32)*encounter(a,range,options.gentle)
      set(v.level.gain,(small?.012:.057)*gain)
      set(v.pan.pan,balance(a.p))
      set(v.oscillator.frequency,(small?337:48)*(1.3+.36*Math.sin(time*.92+a.phase)))
    })
    this.nearby.forEach((v,i)=>{
      const a = f.sounds[i]
      if(!options.effects || !a) { set(v.level.gain,0); return }
      const pulse = .53+.47*Math.sin(TAU*time/a.cycle)
      set(v.level.gain,.047*a.gain*pulse*Math.exp(-distance(a.p,p)/19))
      set(v.oscillator.frequency,a.pitch*(1+.014*pulse))
      set(v.pan.pan,balance(a.p))
    })
  }
}
