import { clamp } from '../core/math.ts'

export const presets = {
  low:    { ratio: .76, reach: 83, population: .55, density: .57, rays: false, detail: false, dust: 320 },
  medium: { ratio: 1, reach: 124, population: .8, density: .8, rays: true, detail: false, dust: 810 },
  high:   { ratio: 1.4, reach: 166, population: 1, density: 1, rays: true, detail: true, dust: 1536 },
  ultra:  { ratio: 2, reach: 226, population: 1, density: 1, rays: true, detail: true, dust: 2400 },
}
export type Quality = typeof presets.medium
export type Tier = keyof typeof presets | 'auto'
export type Preferences = { tier: Tier, tuning: Partial<Quality> }

export class Adaptive {
  level = 2
  samples: number[] = []
  settle = 0
  smoothRuns = 0
  private lowRatio = presets.low.ratio
  private consecutive = 0

  get tier(): keyof typeof presets { return (['low','medium','high','ultra'] as const)[this.level] }

  quality(p: Preferences): Quality {
    const active=presets[p.tier==='auto' ? this.tier : p.tier]
    const ratio=p.tier==='auto' && this.level===0 ? this.lowRatio : active.ratio
    return { ...active,ratio,...p.tuning }
  }

  private reduce(ms: number, minRatio: number) {
    if(this.level>0) this.level=Math.max(0,this.level-(ms>100?2:1))
    else if(ms>35) {
      const ratio=this.lowRatio*clamp(Math.sqrt(29/ms),.56,.91)
      this.lowRatio=clamp(Math.floor(ratio*20)/20,minRatio,presets.low.ratio)
    }
    this.consecutive=this.smoothRuns=this.settle=this.samples.length=0
  }

  // Keep launch stalls out of ordinary statistics. A sustained sequence
  // of slow frames needs a faster response, even at very high display DPR.
  frame(ms: number,shortSide = 720) {
    if(!Number.isFinite(ms) || ms<=0) {
      this.consecutive=0
      return
    }
    // Four consecutive sub-8 Hz frames can cost seconds, even during
    // startup. Separate them from a single stall in shader compilation.
    this.consecutive=ms>125 ? this.consecutive+1:0
    const floor=clamp(350/Math.max(1,shortSide),.22,presets.low.ratio)
    if(this.consecutive>=4 && (this.level || this.lowRatio>floor)) {
      this.reduce(ms,floor)
      if(!this.level) this.lowRatio=clamp(this.lowRatio,floor,Math.max(floor,.5))
      return
    }
    if(this.settle<650) { this.settle+=ms; return }
    this.samples.push(Math.min(ms,1000))
    if(this.samples.length===12) {
      const streak=this.samples.filter(x=>x>48)
      if(streak.length>=10) return this.reduce(Math.min(...streak),floor)
    }
    if(this.samples.length<90) return
    this.samples.sort((a,b)=>a-b)
    const median=this.samples[45], slow=this.samples[82]
    this.samples.length=0
    if((this.level>0 && (median>27 || slow>43)) || median>35)
      return this.reduce(median,floor)
    this.smoothRuns=median<18 && slow<21 ? this.smoothRuns+1 : 0
    if(this.smoothRuns>=6) {
      if(!this.level && this.lowRatio<presets.low.ratio)
        this.lowRatio=Math.min(this.lowRatio+.1,presets.low.ratio)
      else this.level=Math.min(this.level+1,3)
      this.settle=this.smoothRuns=0
    }
  }
}
