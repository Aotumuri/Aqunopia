import { test } from 'node:test'
import assert from 'node:assert/strict'
import { arrival, exposure, exposureAt, phase } from '../src/ui/sequence.ts'

const folded={from:0,to:0 as const,start:-Infinity,duration:0}
test('a light reversal begins at its exact interrupted extent in either direction',()=>{
  const first=exposure(folded,2000,true,false)
  assert(first.duration>0)
  for(let i=1;i<first.duration;i+=7) {
    const now=first.start+i
    const extent=exposureAt(first,now)
    const back=exposure(first,now,false,false)
    assert.equal(exposureAt(back,now),extent)
    assert.equal(exposureAt(back,now+back.duration),0)
    const midway=now+back.duration/2
    const again=exposure(back,midway,true,false)
    assert.equal(exposureAt(again,midway),exposureAt(back,midway))
    assert.equal(exposureAt(again,midway+again.duration),1)
    assert(again.duration<first.duration)
  }
})

test('motion reduction directly exposes or removes all information',()=>{
  const open=exposure(folded,1,true,true)
  assert.equal(open.duration,0)
  assert.equal(exposureAt(open,1),1)
  const close=exposure(open,2,false,true)
  assert.equal(exposureAt(close,2),0)
})

test('control traces advance symmetrically and finish before the sweep ends',()=>{
  for(let i=0;i<=90;i++){
    const t=i*Math.PI/180,side=arrival(t)
    assert(side>.35 && side<.63)
    assert(arrival(t,true)<side)
    assert(Math.abs(side-arrival(Math.PI/2-t))<1e-10)
    assert.equal(phase(0,side,side+.35),0)
    assert.equal(phase(1,side,side+.35),1)
  }
})
