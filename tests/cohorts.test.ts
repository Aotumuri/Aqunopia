import assert from 'node:assert/strict'
import { test } from 'node:test'
import { vec,offset } from '../src/core/math.ts'
import { ranges } from '../src/life/habitats.ts'
import { ground } from '../src/world/ground.ts'
import { naturalBed, OFFICIAL, seedKey } from '../src/world/ocean.ts'
import { Obstacles } from '../src/world/solids.ts'

function ocean(label:string) {
  const seed=seedKey(label)
  return {seed,space:{floor:ground(naturalBed(seed)),obstacles:new Obstacles(),surface:-.35}}
}

test('a moving activation boundary keeps a stock key on one cohort',()=>{
  let checked=0
  for(const label of [OFFICIAL,'Kuroshio','Drift']) {
    const {seed,space}=ocean(label)
    for(const p of [vec(307,-18,-89),vec(0,-5,-6),vec(-302,-42,149),vec(123,-221,1024)]) {
      const first=ranges(seed,space,p)
      for(const dx of [-16,14]) {
        const second=new Map(ranges(seed,space,offset(p,dx,0,0)).map(n=>[n.key,n]))
        for(const n of first) if(second.has(n.key)) {
          checked++
          assert.deepEqual(n,second.get(n.key))
        }
      }
    }
  }
  assert(checked>400)
})
