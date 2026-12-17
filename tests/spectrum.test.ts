import test from 'node:test'
import assert from 'node:assert/strict'
import { TAU } from '../src/core/math.ts'
import { phaseCount, ripple, swell, wavePhases } from '../src/render/spectrum.ts'

test('one optical tick advances every component of an old ocean, even across a phase wrap',()=>{
  const before=new Float32Array(phaseCount),after=before.slice()
  const bands=[...swell,...ripple]
  assert.equal(bands.length,phaseCount)
  let wraps=0
  for(const days of [0,1,7,30,180,365]) {
    const time=36+days*86400
    wavePhases(before,time)
    wavePhases(after,time+1/60)
    bands.forEach(({rate},i)=>{
      assert(Math.abs(before[i])<=TAU && Math.abs(after[i])<=TAU)
      const step=before[i]-after[i]
      if(step<0) wraps++
      const error=step-rate/60
      assert(Math.abs(Math.atan2(Math.sin(error),Math.cos(error)))<.000002)
    })
    const restored=after.slice()
    wavePhases(restored,time)
    assert.deepEqual(restored,before)
  }
  assert(wraps>0)
})

test('the wind field tiles at the floating origin and remains resolvable in the wave target',()=>{
  for(const [bands,metres] of [[swell,16],[ripple,2]] as const) {
    for(const {x,y,rate} of bands) {
      assert(Number.isInteger(x*4096/metres) && Number.isInteger(y*4096/metres))
      assert(Math.max(Math.abs(x),Math.abs(y))<160)
      assert(rate>0 && rate<30*Math.PI)
    }
  }
})
