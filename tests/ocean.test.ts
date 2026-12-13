import { test } from 'node:test'
import assert from 'node:assert/strict'
import { cell, random } from '../src/core/random.ts'
import { naturalBed, seedKey, climate, habitat, climates, seaLevel, OFFICIAL, sky, DAY, MAX_COORD } from '../src/world/ocean.ts'
import { ground } from '../src/world/ground.ts'

test('visiting remote places in a different order cannot perturb terrain', () => {
  const key = seedKey('灯台 ✧')
  const r = random(34)
  const places = Array.from({ length: 2048 }, () => [(r()-.5) * MAX_COORD, (r()-.5) * MAX_COORD])
  const first = ground(naturalBed(key)), second = ground(naturalBed(key))
  const a = places.map(([x,z]) => first(x,z))
  const b = places.toReversed().map(([x,z]) => second(x,z)).reverse()
  assert.deepEqual(a,b)
  assert(a.every(y => y < -3 && Number.isFinite(y)))
  assert.notEqual(cell(key,2,-5), cell(key,2 + 2 ** 32,-5))
  assert.equal(seedKey('カ\u3099'), seedKey('ガ'))
  assert.notEqual(seedKey(OFFICIAL),key)
})

test('home, plate margins and negative-coordinate joins remain submerged and continuous', () => {
  for (let i = 0; i < 80; i++) {
    const f = naturalBed(seedKey('reef' + i))
    assert(f(0,0) < -7 && f(0,0) > -18)
    for (const x of [-275,-245,-96,-47,0,32,47,96,245,275]) {
      assert(Math.abs(f(x-1e-5,0) - f(x+1e-5,0)) < .005)
      assert(Math.abs(f(0,x-1e-5) - f(0,x+1e-5)) < .005)
    }
  }
})

test('floor interpolation follows mesh triangles through both diagonal halves', () => {
  const bed = ground((x,z) => x * z)
  assert.equal(bed(.125,.375),.0625)
  assert.equal(bed(.375,.125),.0625)
  assert.equal(bed(.25,.25),.125)
  assert.equal(bed(-.5,1),-.5)
})

test('sparse placement queries match the repeated collision sampler at negative seams', () => {
  const terrain = naturalBed(seedKey(OFFICIAL)), sample = ground(terrain,false), floor = ground(terrain)
  for (let i = -48; i < 48; i++) {
    const x = i * 64 + i % 3 * .113, z = i * 89.753
    assert.equal(sample(x,z),floor(x,z))
    assert.equal(sample(z,x),floor(z,x))
  }
})

test('the official ocean supports the whole habitat range with continuous physical fields', () => {
  const s = seedKey(OFFICIAL), bed = naturalBed(s)
  const found = new Set<string>()
  for (let i = -36; i < 37; i++) for (let j = -36; j < 37; j++) {
    const x = i * 73, z = j * 91, floor = bed(x,z)
    for (const y of [floor+1, -2]) {
      const h = habitat(s,x,z,y)
      found.add(climate(h,y,floor))
      const next = habitat(s,x+.001,z-.001,y)
      assert(Math.abs(h.temperature-next.temperature) < .01)
      assert(Math.abs(h.reef-next.reef) < .01)
    }
  }
  assert.deepEqual(found, new Set(climates))
  assert(sky(0).daylight > sky(DAY * .5).daylight)
  assert(seaLevel(100) > seaLevel(0) && seaLevel(Number.MAX_VALUE) < 1)
})
