import test from 'node:test'
import assert from 'node:assert/strict'
import { balance } from '../src/sound.ts'
import { settings } from '../src/state/session.ts'

test('under a reading, only quiet water and consented instrument sounds remain',()=>{
  const o={...settings('ja'),sound:true,volume:.5}
  assert.deepEqual(balance(o,'explore'),{sea:.5,world:.5,cues:.5,awake:true})
  assert.deepEqual(balance(o,'read'),{sea:.16,world:0,cues:.5,awake:true})
  assert.deepEqual(balance(o,'pause'),{sea:0,world:0,cues:.5,awake:false})
  assert.deepEqual(balance({...o,water:false},'read'),{sea:0,world:0,cues:.5,awake:false})
  assert.deepEqual(balance({...o,cues:false},'read'),{sea:.16,world:0,cues:0,awake:true})
})

test('full silence and rest never gain a sustained mix from the reading glass',()=>{
  const zero={sea:0,world:0,cues:0,awake:false}
  for(const mode of ['read','explore','pause','silent'] as const) {
    const o=settings('ja')
    assert.deepEqual(balance(o,mode),zero)
    assert.deepEqual(balance({...o,sound:true,volume:0},mode),zero)
    assert.deepEqual(balance({...o,sound:true},'silent'),zero)
  }
})
