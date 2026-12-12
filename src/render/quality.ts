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

  get tier(): keyof typeof presets { return (['low','medium','high','ultra'] as const)[this.level] }

  quality(p: Preferences): Quality {
    return { ...presets[p.tier === 'auto' ? this.tier : p.tier], ...p.tuning }
  }

  // A long smooth interval is needed to go back up. Ignore pauses and first paint.
  frame(ms: number) {
    if (ms <= 0 || ms > 300) return
    if (this.settle < 1200) { this.settle += ms; return }
    this.samples.push(ms)
    if (this.samples.length < 90) return
    this.samples.sort((a,b) => a-b)
    const median = this.samples[45], slow = this.samples[82]
    this.samples.length = 0
    this.smoothRuns = median < 18 && slow < 21 ? this.smoothRuns + 1 : 0
    const change = median > 27 || slow > 43 ? -1 : this.smoothRuns >= 6 ? 1 : 0
    if (change) {
      this.level = clamp(this.level + change,0,3)
      this.settle = 0
      this.smoothRuns = 0
    }
  }
}
