import { test } from 'node:test'
import assert from 'node:assert/strict'
import { growTile } from '../src/world/garden.ts'
import { Grove } from '../src/world/grove.ts'
import { Obstacles } from '../src/world/solids.ts'
import { seedKey, naturalBed, OFFICIAL } from '../src/world/ocean.ts'
import { vec } from '../src/core/math.ts'
import { reefs } from '../src/geometry/reef.ts'
import { garden } from '../src/geometry/garden.ts'
import { validate } from '../src/geometry/mesh.ts'

test('every asset has a finite near, medium and remote surface', () => {
  for (const [key,make] of Object.entries({...garden,...reefs})) {
    const versions = [0,1,2].map(lod=>make(lod))
    for (const g of versions) assert(validate(g),key)
    assert(versions[2].indices.length < versions[0].indices.length,key)
  }
})

test('current vegetation never dictates the result of regeneration', () => {
  const s = seedKey(OFFICIAL)
  const bed = naturalBed(s)
  const a = growTile(s,bed,-1,-1)
  growTile(s,bed,4,3)
  assert.deepEqual(a,growTile(s,bed,-1,-1))
  assert(a.items.length > 15)
  assert(a.items.every(p=>p.p.y<0))
})

test('visiting new regions releases contact volumes and leaves the opening clear', () => {
  for (let i=0;i<20;i++) {
    const obs = new Obstacles(), grove = new Grove(i,naturalBed(i),obs)
    const home = vec(0,-5.7,0)
    grove.update(home)
    assert(obs.clearance(home)>.65)
    for(let j=0;j<20;j++) grove.update(vec(180*j,-5,-60*j))
    assert(grove.tiles.size < 40)
    grove.dispose()
    assert.equal(obs.size,0)
    assert.equal(obs.bins.size,0)
  }
})
