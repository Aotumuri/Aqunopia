import test from 'node:test'
import assert from 'node:assert/strict'
import { collect, fixture, type Light } from '../src/render/lights.ts'
import { vec } from '../src/core/math.ts'

test('local lighting is camera relative, bounded, and continuous at a ranking tie',()=>{
  const x=2**36
  const sources:Light[]=Array.from({length:9},(_,i)=>({p:vec(x+i,-2,0),reach:7,color:[1,1,1]}))
  const active=collect(sources,vec(x+.5,-2,0))
  assert.equal(active.length,6)
  assert.equal(active[0].point.x,-.5)
  assert.equal(collect(sources,vec()).length,0)
  assert.equal(collect(sources,vec(x+3,-2,0))[5].fade,0)
})

test('a fixed beam rebases its aim and hands off through a continuous zero',()=>{
  const x=2**32
  const a={p:vec(x-4,4,0),reach:9,color:[1,.43,.27] as const,aim:vec(x-4,1,1)}
  const b={p:vec(x+4,4,0),reach:9,color:[1,.43,.27] as const,aim:vec(x+4,1,1)}
  const choose=(d:number)=>fixture(collect([a,b],vec(x+d,2,0)))
  assert.equal(choose(0),undefined)
  for(const k of [-1,1]) {
    assert.equal(choose(k*24),undefined)
    assert((choose(k*.01)?.fade??1)<.001)
    assert.equal(choose(k*3)?.fade,1)
    assert.deepEqual(choose(k*3)?.target,vec(k,-1,1))
  }
  assert.equal(fixture(collect([{...a,aim:undefined}],a.p)),undefined)
})
