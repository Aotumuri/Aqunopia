import { test } from 'node:test'
import assert from 'node:assert/strict'
import { cross, distance, dot, length, lerp, madd, scale, sub, vec } from '../src/core/math.ts'
import { block, facet, free, Obstacles, stroke, sweep } from '../src/world/solids.ts'

const r=.29,start=vec(0,-4,0)
const seabed=()=>({floor:()=>start.y-r,surface:0,obstacles:new Obstacles()})

test('an oblique stroke keeps its component along the seam between a ledge and the bed',()=>{
  const s=seabed()
  for(const k of [-1,1])for(const tilt of [.17,.49,.94,1.28]) {
    const n=vec(.8*k*Math.cos(tilt),-Math.sin(tilt),-.6*Math.cos(tilt))
    const along=vec(.6*k,0,.8),b=cross(n,along)
    const p=madd(start,n,-r-.00001)
    const ledge=facet(madd(madd(p,b,12),along,-12),madd(madd(p,b,12),along,12),madd(p,b,-12))
    const release=s.obstacles.include([ledge])
    assert(free(s,start,r))
    for(const rate of [30,60,120,144]) {
      const delta=scale(vec(0,-1.08,3.42),1/rate)
      let q=start
      for(let i=0;i<rate;i++){
        const next=stroke(s,q,delta)
        assert(distance(q,next)<=length(delta)+1e-10)
        assert(Math.abs(dot(sub(next,q),along)-dot(delta,along))<1e-8)
        for(let j=1;j<=8;j++)assert(free(s,lerp(q,next,j/8),r))
        q=next
      }
      assert(Math.abs(dot(sub(q,start),along)-2.736)<1e-7)
    }
    release()
  }
})

test('a head-on obstruction does not choose a side or propel a resting eye',()=>{
  const sea=seabed()
  sea.obstacles.include([block(vec(0,-4,r+.02),vec(8,4,.02))])
  for(const d of [vec(),vec(0,0,.16),vec(0,-.05,.07),vec(0,-.2,1.6)]){
    assert(distance(start,stroke(sea,start,d))<1e-8)
  }
  const away=vec(0,.1,-.6)
  assert.deepEqual(stroke(sea,start,away),sweep(sea,start,away))
})
