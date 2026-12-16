import { test } from 'node:test'
import assert from 'node:assert/strict'
import { offset, vec } from '../src/core/math.ts'
import { random } from '../src/core/random.ts'
import { envelope } from '../src/world/envelope.ts'
import { profiles } from '../src/world/profiles.ts'
import { block, ellipsoid, Obstacles, type Solid } from '../src/world/solids.ts'

function outcrops(origin:number) {
  const rng=random(691034),items:Solid[]=[]
  for(let i=0;i<308;i++) {
    const x=origin+Math.floor(rng()*29)-10
    const z=origin+Math.floor(rng()*17)-8
    const p=vec(x+.711*rng(),-7.631+1.374*rng(),z+.841*rng())
    const r=.21+.826*rng()
    if(i%4===0) items.push(ellipsoid(p,vec(r,r,r)))
    else items.push(envelope(p,profiles.whorl,r,6.28*rng(),.973*rng()-.436))
  }
  return items
}

test('fixed contact groups preserve near, wide and host-excluded probes across cell seams',()=>{
  for(const origin of [0,-(2**32)]) {
    const a=new Obstacles(),b=new Obstacles()
    const parts=outcrops(origin),item=block(parts[13].p,vec(.4,.2,.6))
    const release=a.include(parts),releaseGrouped=b.include(parts,true)
    const lift=a.include([item]),detach=b.include([item])
    assert.equal(a.size,b.size)
    assert.deepEqual(new Set(a.bins.keys()),new Set(b.bins.keys()))
    const entries=(o:Obstacles)=>[...o.bins.values()].reduce((n,q)=>n+q.size,0)
    assert(entries(b)<entries(a))
    const rng=random(42)
    for(let i=0;i<1800;i++) {
      const host=parts[i%parts.length].p
      const p=offset(host,1.28*rng()-.84,6.7*rng()-.738,1.397*rng()-.66)
      const skip=i%3===0?host:undefined
      for(const r of [.29,.5,2,2.8,4.65])
        assert.equal(b.clearance(p,r,skip),a.clearance(p,r,skip))
      if(i===820) {lift();detach()}
    }
    release()
    releaseGrouped()
    assert.equal(b.bins.size,0)
    assert.equal(b.size,0)
  }
})
