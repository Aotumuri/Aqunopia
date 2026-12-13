import type { SpeciesKey } from './species.ts'

interface Rig {
  base:number
  range:number
  span:number
  radius:number
  breathe:number
  banked:boolean
}

// Range is the minimum projected body length in pixels, span is the
// multiplier for the two detail transitions. Large passers use their
// own presence and clearance rules.
export const rigs:Partial<Record<SpeciesKey,Rig>>={
  tang:{base:100,range:49,span:1,radius:.68,breathe:5.81,banked:false},
  ray:{base:110,range:46,span:2,radius:1.4,breathe:1.91,banked:false},
  silver:{base:190,range:64,span:1,radius:.68,breathe:5.81,banked:true},
  butterfly:{base:250,range:28,span:1,radius:1.08,breathe:5.81,banked:true},
  turtle:{base:260,range:18,span:1,radius:.74,breathe:1.24,banked:true},
}
