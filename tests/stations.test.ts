import { test } from 'node:test'
import assert from 'node:assert/strict'
import { stations } from '../src/ui/stations.ts'

test('each tool has an unobstructed touch area in portrait, landscape and on a round shell',()=>{
  for(const [width,height] of [[233,379],[395,230],[405,270],[324,324],[470,464]]) {
    const w=.6*width,h=.6*height
    for(const count of [5,6]) {
      const points=stations(w,h,count)
      assert.equal(points.length,count)
      assert(Math.abs(points[0]-Math.PI/40)<.0001)
      assert(Math.abs(points.at(-1)!-19*Math.PI/40)<.001)
      for(let i=1;i<count;i++) {
        const a=points[i-1],b=points[i]
        assert(a<b)
        assert(Math.max((Math.cos(a)-Math.cos(b))*w,(Math.sin(b)-Math.sin(a))*h)>=44)
      }
    }
  }
})

test('no stale stations when device-specific tools are absent',()=>{
  assert.deepEqual(stations(144,144,0),[])
  assert.deepEqual(stations(144,144,1),[Math.PI/4])
})
