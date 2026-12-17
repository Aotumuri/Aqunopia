import assert from 'node:assert/strict'
import { test } from 'node:test'
import { heading, vec } from '../src/core/math.ts'
import { confine, withinWorld } from '../src/explore/motion.ts'
import { Pilot } from '../src/explore/pilot.ts'
import { Survey } from '../src/explore/survey.ts'
import { backup, importFile } from '../src/state/backup.ts'
import { fresh, identifier } from '../src/state/session.ts'
import { readLink, share } from '../src/state/share.ts'
import { readSession } from '../src/state/validate.ts'
import { MAX_COORD, SIGHT_RANGE } from '../src/world/ocean.ts'
import { block, free, Obstacles } from '../src/world/solids.ts'

const sea=()=>({surface:0,obstacles:new Obstacles(),floor:()=>-9})

test('observed terrain and wildlife beyond every travel limit remain readable, exact and shareable',async()=>{
  for(const sign of [-1,1]) for(const axis of ['x','z'] as const) {
    const session=fresh(0)
    const {pose}=session
    pose.p[axis]=sign*(MAX_COORD-.25)
    const face=vec()
    face[axis]=sign
    pose.yaw=heading(face)
    pose.pitch=-.64
    const survey=new Survey(session.samples)
    survey.mark(vec(-.013,-4,-.002),0)
    assert.deepEqual(session.samples[0],[0,-4,0,0])
    survey.update(pose,10,sea(),1,.75)
    assert(session.samples.some(p=>Math.abs(p[axis==='x'?0:2])>MAX_COORD))
    const target={...pose.p,[axis]:pose.p[axis]+sign*SIGHT_RANGE}
    session.observations.push({id:identifier(),p:target,subject:'whale',text:'',star:false,time:0,alias:''})
    session.target=target
    const file=await backup(session,async()=>{throw Error('Unexpected photo')})
    const {world}=await importFile(file,0)
    assert.deepEqual(world.samples,session.samples)
    assert.deepEqual(world.observations[0].p,target)
    const url=new URL(share('https://example.test/',world.seed,target))
    assert.deepEqual(readLink(url.hash)?.target,target)
    const pilot=new Pilot()
    pilot.start('revisit',world)
    pilot.tick({session:world,sea:sea(),survey,animals:[],drift:vec()},1/30)
    assert(pilot.arrived)
    assert.deepEqual(world.target,target)
    assert.throws(()=>readSession({...world,pose:{...pose,p:target}},0))
    assert.throws(()=>readSession({...world,target:{...target,[axis]:target[axis]+sign}},0))
  }
})

test('deflected steps stop in navigable water instead of projecting through the boundary wall',()=>{
  const s=sea(),p=vec(MAX_COORD,-4,0),q=vec(MAX_COORD+2,-4,-1)
  s.obstacles.include([block(vec(MAX_COORD,-4,-1),vec(.18,2,.14))])
  const next=confine(s,p,q)
  assert(withinWorld(next))
  assert(free(s,next,.29))
  assert(next.z<0 && next.z>-.58)
  assert.equal(q.x,MAX_COORD+2)
})
