import type { Exposure } from '../ui/sequence.ts'
import { instruments, score } from './glass.ts'

interface Gesture {
  gain:GainNode
  sources:Map<AudioBufferSourceNode,number>
}

// One short voice group per gesture. On reversal all future attacks from the
// previous gesture stop on the audio clock, including those yet to start.
export class Projector {
  private ctx:AudioContext
  private samples:ReturnType<typeof instruments>
  private idle:()=>void
  private bus:GainNode
  private live?:Gesture
  private fading=new Set<Gesture>()

  constructor(ctx:AudioContext,idle:()=>void) {
    this.ctx=ctx
    this.samples=instruments(ctx)
    this.idle=idle
    this.bus=ctx.createGain()
    this.bus.connect(ctx.destination)
  }

  get playing() { return !!this.live }

  level(volume:number) {
    this.bus.gain.value=volume
    if(!volume) this.cancel(true)
  }

  cancel(hard=false) {
    const group=this.live
    const at=this.ctx.currentTime
    if(hard) {
      if(group) this.fading.add(group)
      for(const g of this.fading) {
        g.gain.disconnect()
        for(const source of g.sources.keys()) source.stop(at)
      }
      this.live=undefined
      this.fading.clear()
      return
    }
    if(!group || this.fading.has(group)) return
    this.fading.add(group)
    group.gain.gain.cancelScheduledValues(at)
    group.gain.gain.setTargetAtTime(0,at,.002)
    for(const [source,start] of group.sources) source.stop(at+(start>=at?0:.012))
  }

  play(seq:Exposure) {
    this.cancel()
    const notes=score(seq)
    if(!notes.length) return
    const ctx=this.ctx
    const group:Gesture={gain:ctx.createGain(),sources:new Map()}
    this.live=group
    group.gain.connect(this.bus)
    const start=ctx.currentTime
    const tail=start+seq.duration/1000+.018
    group.gain.gain.setTargetAtTime(0,tail,seq.duration?.024:.012)
    for(const {shape,at,level} of notes) {
      const source=ctx.createBufferSource()
      source.buffer=this.samples.get(shape)!
      if(seq.sheet) source.playbackRate.value=.84
      const gain=ctx.createGain()
      gain.gain.value=level
      source.connect(gain).connect(group.gain)
      group.sources.set(source,start+at/1000)
      source.onended=()=>{
        group.sources.delete(source)
        source.disconnect()
        gain.disconnect()
        if(group.sources.size) return
        group.gain.disconnect()
        this.fading.delete(group)
        if(this.live===group) {
          this.live=undefined
          this.idle()
        }
      }
      source.start(start+at/1000)
      source.stop(tail+.13)
    }
  }
}
