import test from 'node:test'
import assert from 'node:assert/strict'
import { settings } from '../src/state/session.ts'
import { preferences } from '../src/state/preferences.ts'
import { Shelf } from '../src/state/store.ts'
import { opening } from '../src/state/open.ts'
import { share } from '../src/state/share.ts'

test('settings stay bounded across sessions and sound requires a gesture',()=>{
  const o=settings('en-GB')
  o.language='ja'
  o.gentle=true
  o.cues=false
  assert.equal(preferences('ja','{"cues":"false"}').cues,true)
  o.tuning={reach:117,rays:false}
  assert.deepEqual(preferences('ja','not-json'),settings('ja'))
  assert.deepEqual(preferences('en',JSON.stringify({...o,sound:true,volume:3,
    tuning:{...o.tuning,density:-1,unknown:42}})),o)
})

test('shared locations select the seed and steer from the saved viewpoint',async()=>{
  const s=new Shelf(0)
  const {world}=await opening(s,'')
  world.pose.p.x=17
  await s.save(world)
  const target={x:64,y:-20,z:-7}
  const incoming=(seed:string)=>new URL(share('https://example.test/',seed,target)).hash
  const a=await opening(s,incoming(world.seed))
  assert.equal(a.world.id,world.id)
  assert.equal(a.world.pose.p.x,17)
  assert.deepEqual(a.world.target,target)
  const b=await opening(s,incoming('淡雪'))
  assert.equal(b.world.seed,'淡雪')
  assert.equal(b.world.pose.p.x,0)
  assert.deepEqual(b.world.target,target)
  assert.equal((await opening(s,'#v=-1')).warning,'version')
  assert.equal((await s.load(world.id)).target,null)
})
