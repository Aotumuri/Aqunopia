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
export const rigs:Partial<Record<SpeciesKey|'lyretail'|'surge',Rig>>={
  anthias:{base:270,range:42,span:1.86,radius:.61,breathe:8.61,banked:true},
  lyretail:{base:280,range:38,span:1.36,radius:.61,breathe:7.92,banked:true},
  tang:{base:100,range:49,span:1,radius:.68,breathe:5.81,banked:false},
  ray:{base:110,range:46,span:2,radius:1.4,breathe:1.91,banked:false},
  wrasse:{base:4030,range:43,span:1.06,radius:.61,breathe:5.86,banked:true},
  surge:{base:4050,range:43,span:1.14,radius:.61,breathe:6.39,banked:true},
  chromis:{base:4040,range:39,span:1.63,radius:.61,breathe:8.33,banked:true},
  jack:{base:4000,range:58,span:.89,radius:.65,breathe:4.38,banked:true},
  silver:{base:190,range:64,span:1,radius:.68,breathe:5.81,banked:true},
  butterfly:{base:250,range:28,span:1,radius:1.08,breathe:5.81,banked:true},
  turtle:{base:260,range:18,span:1,radius:.74,breathe:1.24,banked:true},
}
