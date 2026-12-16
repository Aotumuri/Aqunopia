import { smooth, TAU } from '../core/math.ts'
import type { Animal } from './behavior.ts'
import { species } from './species.ts'

// Large articulated bodies keep their full silhouette at every density.
export function represented(a:Animal,distance:number,population:number) {
  return population>=1 || distance<=16 || a.phase<=population*TAU ||
    a.kind==='veil' || a.kind==='sleeper'
}

// One classification for deliberate approaches, close calls and rendering.
// It never controls habitat, predation, stock or the world collision grid.
export const intimidating=(a:Animal)=>species[a.kind].manner==='hunt' || a.size>8

export function encounter(a:Animal,distance:number,gentle:boolean) {
  if(!gentle || !intimidating(a)) return 1
  if(a.kind==='veil' || a.kind==='sleeper')
    return smooth(1.18*a.size,1.93*a.size,distance)
  const near=Math.max(.6+a.radius,.74*a.size)
  return smooth(near,near+Math.max(4.4,.65*a.size),distance)
}
