import { test } from 'node:test'
import assert from 'node:assert/strict'
import { distance, heading, inclination, lerp, madd, sub, unit, vec, type Vec } from '../src/core/math.ts'
import { viewSubject } from '../src/explore/survey.ts'
import type { Pose } from '../src/state/session.ts'
import { nameOf } from '../src/ui/names.ts'
import { growTile } from '../src/world/garden.ts'
import { ground } from '../src/world/ground.ts'
import { recessed } from '../src/world/limestone.ts'
import { naturalBed, seedKey } from '../src/world/ocean.ts'
import { ellipsoid, free, Obstacles, unobstructed } from '../src/world/solids.ts'

test('photograph a coral in a concavity without seeing through stone or a neighbour',()=>{
  const seed=seedKey('Aqunopia'),floor=ground(naturalBed(seed))
  const garden=growTile(seed,floor,0,-1)
  const sea={surface:0,obstacles:new Obstacles(),floor}
  sea.obstacles.include(garden.solids)
  const p=vec(4.003,-6.662,-8.917)
  const colony=garden.items.flatMap(g=>g.bushes??[]).find(b=>distance(b.center,vec(4.557,-6.877,-8.812))<.01)!
  assert(colony)
  const {support,center,size}=colony
  const shot={subject:'cauliflower',p:center,size:.438*size,support}
  const aim=(eye:Vec)=>{
    const d=sub(center,eye)
    const pose={p:eye,yaw:heading(d),pitch:inclination(d)} as Pose
    return viewSubject(pose,[shot],sea)
  }
  // Check the original photograph and a view that grazes the
  // tighter collision envelope of the eroded ledge.
  assert(free(sea,p,.29))
  assert.equal(aim(p),shot)
  const angle=vec(4.003,-6.8,-9.469)
  assert(free(sea,angle,.29))
  const ray=madd(center,unit(sub(angle,center)),.64*shot.size)
  assert(!unobstructed(sea,angle,ray,.04))
  assert.equal(aim(angle),shot)
  const beyond=madd(support.p,unit(sub(support.p,center)),3.6)
  assert(recessed(support,beyond,center,shot.size))
  assert.equal(aim(beyond),undefined)
  for(const eye of [p,angle]) {
    const release=sea.obstacles.include([ellipsoid(lerp(eye,center,.31),vec(.064,.064,.064))])
    assert.equal(aim(eye),undefined)
    release()
    assert.equal(aim(eye),shot)
  }
  assert.equal(nameOf(shot.subject,{language:'ja'}),'ハナヤサイサンゴの仲間')
  assert.equal(nameOf(shot.subject,{language:'en'}),'Cauliflower coral')
})
