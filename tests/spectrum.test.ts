import test from 'node:test'
import assert from 'node:assert/strict'
import { TAU } from '../src/core/math.ts'
import { weatherPhases } from '../src/render/windrow.ts'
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

test('the foam current, drift and packet clocks tile across long intervals',()=>{
  const phase=new Float32Array(4)
  const cyclic=(a:number,b:number,period=1)=>{
    const d=(a-b)/period
    assert(Math.abs(d-Math.round(d))*period<.0006)
  }
  for(const age of [0,5000,100000,4096/.187,4096/.075,365*86400]) {
    for(const time of [age+1/60,Math.max(0,age-1/60)]) {
      weatherPhases(phase,time)
      cyclic(phase[0],time*.187,4096)
      cyclic(phase[1],-time*.075,4096)
      for(const rate of [.012,-.007,.043,-.019,-.0688,.0304,-.715,.013,.204])
        cyclic(phase[2]*rate,time*rate)
      for(const rate of [.00039,.00041,.0027,.0031,-.0033,-.0028,.00067,-.00052,.00048,-.00037])
        cyclic(phase[3]*rate,time*rate)
    }
  }
})
