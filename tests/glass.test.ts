import assert from 'node:assert/strict'
import test from 'node:test'
import { glass, score, type Shape } from '../src/audio/glass.ts'
import { exposure } from '../src/ui/sequence.ts'

const up=exposure({from:0,to:0,duration:0,start:-Infinity},10,true,false)
const down=exposure(up,1040,false,false)

test('the split and meeting of light trigger their own resonances',()=>{
  assert.deepEqual(score(up).map(n=>n.shape),['strike','limb','seam','glint'])
  assert.deepEqual(score(up).map(n=>n.at),[0,.187*425,.614*425,.82*425])
  assert.deepEqual(score(down).map(n=>n.shape),['slip','limb','lock'])
  assert.deepEqual(score(down).map(n=>Math.abs(n.at)),[0,.4*245,.88*245])
})

test('reversals do not replay a full attack and rapid use is quieter',()=>{
  const back=exposure(up,180,false,false)
  assert.deepEqual(score(back).map(n=>n.shape),['lock'])
  const again=exposure(back,206,true,false)
  assert.deepEqual(score(again).map(n=>n.shape),['seam'])
  assert(score(again).every(n=>n.level<1 && n.at<=again.duration))
  const repeat=exposure(down,1510,true,false)
  assert.deepEqual(score(repeat).map(n=>n.shape),['limb','seam'])
  assert.deepEqual(score(exposure(up,28,false,false)),[])
  const reduced=score(exposure(down,3000,true,true))
  assert.deepEqual(reduced,[{shape:'strike',at:0,level:.5}])
  assert.deepEqual(score(exposure(up,2010,true,false)),[])
})

test('glass tails are short, tapered, stereo and repeatable at common rates',()=>{
  for(const hz of [24000,44100,48000,96000]) {
    const shapes=new Set<Shape>([...score(up),...score(down)].map(n=>n.shape))
    for(const shape of shapes) {
      const left=glass(shape,hz,-1),right=glass(shape,hz,1)
      assert.deepEqual(left,glass(shape,hz,-1))
      assert.notDeepEqual(left,right)
      for(const side of [left,right]) {
        assert(side.length<=hz*.36 && side.length===left.length)
        assert(Math.abs(side[0])===0 && side.at(-1)===0)
        const peak=Math.max(...side.map(Math.abs))
        assert(peak>.008 && peak<.15)
      }
    }
  }
})
