import test from 'node:test'
import assert from 'node:assert/strict'
import { collect, type Light } from '../src/render/lights.ts'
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
