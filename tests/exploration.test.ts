import assert from 'node:assert/strict'
import { test } from 'node:test'
import { distance, heading, sub, vec } from '../src/core/math.ts'
import { MAX, MIN, manual, Motion, shift } from '../src/explore/motion.ts'
import { Pilot, type Mode } from '../src/explore/pilot.ts'
import { detour } from '../src/explore/route.ts'
import { Survey, viewSubject } from '../src/explore/survey.ts'
import { fresh } from '../src/state/session.ts'
import { block, free, Obstacles, unobstructed } from '../src/world/solids.ts'

const flat = () => ({ surface:-.3, obstacles:new Obstacles(),floor:()=>-16 })

test('a one-sided feature cannot be observed through thin substrate',()=>{
  const sea=flat()
  const face={p:vec(0,-4,0),subject:'sample',size:1.2,normal:vec(0,0,1)}
  const {pose}=fresh(1)
  const aim=(x:number,z:number)=>{
    pose.p=vec(x,-4,z)
    pose.yaw=heading(sub(face.p,pose.p))
    pose.pitch=0
    return viewSubject(pose,[face],sea)
  }
  assert.equal(aim(1,0),undefined)
  sea.obstacles.include([block(vec(0,-4,-.14),vec(1,1,.07))])
  assert.equal(aim(.5,2),face)
  assert.equal(aim(.5,-2),undefined)
  sea.obstacles.include([block(vec(0,-4,1.2),vec(.6,.6,.11))])
  assert.equal(aim(.5,2),undefined)
})

test('manual diagonal travel respects the speed cap in all dimensions', () => {
  const motion = new Motion(), {pose} = fresh(1), sea = flat()
  shift(pose,-160)
  assert.equal(pose.speed,MIN)
  shift(pose,160)
  assert.equal(pose.speed,MAX)
  const command = manual(new Set(['KeyW','KeyA','Space','ShiftLeft']),pose,.1)
  for(let i=0;i<50;i++){
    motion.move(sea,pose,command,vec(.29,.24,.18),.016)
    assert(motion.speed<=MAX+.00001)
  }
  assert(pose.p.x<0 && pose.p.y> -5.7 && pose.p.z<0)
})

test('actual travel stops at the wall even under a sustained command',()=>{
  const motion=new Motion(), {pose}=fresh(1), sea=flat()
  sea.obstacles.include([block(vec(0,-6,-2),vec(17,14,.4))])
  const command={direction:vec(0,0,-1),speed:7}
  for(let i=0;i<60;i++){
    const from=pose.p
    motion.move(sea,pose,command,vec(),1/30)
    assert(Math.abs(motion.travel.z-(pose.p.z-from.z)*30)<1.e-8)
    assert(Math.abs(motion.speed-Math.abs(motion.travel.z))<1.e-8)
  }
  assert(motion.velocity.z< -6)
  assert(Math.abs(motion.travel.z)<.001)
  motion.track(vec(),vec(3,2,1),.5)
  assert.deepEqual(motion.travel,vec(6,4,2))
  motion.stop()
  assert.deepEqual(motion.travel,vec())
})

test('a new map contains no cells behind the observer or behind the first wall', () => {
  const sea = flat(), s = fresh(1), survey = new Survey(s.samples)
  assert.equal(s.samples.length,0)
  sea.obstacles.include([block(vec(0,-6,-4),vec(17,14,.08))])
  for(let t=0;t<12;t++) survey.update(s.pose,t,sea,1,.64)
  assert(s.samples.length>3)
  assert(s.samples.every(([, ,z])=>z>-4.1 && z<=0))
  assert(!survey.visited(vec(0,-6,-110)))
})

test('a track at a cell boundary has the same visibility before and after a restore',()=>{
  const survey=new Survey([])
  const edge=vec(23.98,-24.01,48.001)
  survey.mark(edge,0)
  survey.mark(vec(24.02,-24,48),0)
  survey.mark(edge,2)
  const restored=new Survey(structuredClone(survey.samples))
  restored.mark(edge,0)
  restored.mark(edge,2)
  assert.deepEqual(survey.samples,[[24,-24,48,0],[24,-24,48,2]])
  assert.deepEqual(restored.samples,survey.samples)
  assert.deepEqual(restored.visits,survey.visits)
  assert.deepEqual(restored.known,survey.known)
})

test('local path search routes around a wall with navigable segments', () => {
  const sea = flat(), start=vec(0,-6,0), goal=vec(0,-6,-15)
  sea.obstacles.include([block(vec(0,-6,-7),vec(3,17,.12))])
  assert(!unobstructed(sea,start,goal,.38))
  const path = detour(sea,start,goal)
  assert.deepEqual(path.at(-1),goal)
  let prior = start
  for(const point of path) {
    assert(unobstructed(sea,prior,point,.38))
    prior = point
  }
})

test('pilots remain controllable in all modes and reach a shared destination by swimming', () => {
  for (const mode of ['scenic','drift','life','depth','frontier','course','revisit'] as Mode[]) {
    const session = fresh(1), sea = flat(), survey = new Survey(session.samples)
    const pilot = new Pilot(), motion = new Motion()
    session.target = vec(0,-9,-28)
    const input = {session,sea,survey,drift:vec(.18,.01,.07),animals:[]}
    const start = session.pose.p
    pilot.start(mode,session)
    for(let i=0;i<900 && pilot.mode;i++){
      session.time+=1/30
      const before = session.pose.p
      motion.move(sea,session.pose,pilot.tick(input,1/30),vec(),1/30)
      assert(free(sea,session.pose.p,.29))
      assert(distance(session.pose.p,before)<.2)
    }
    assert(distance(start,session.pose.p)>1,mode)
    if (mode==='course'||mode==='revisit') assert(pilot.arrived,mode)
    pilot.start(null,session)
    assert.equal(pilot.mode,null)
  }
})

test('a long coordinate course climbs an intervening ridge and descends on its other side',()=>{
  const session=fresh(1), survey=new Survey(session.samples)
  const pilot=new Pilot(), motion=new Motion()
  session.pose.p=vec(0,-161,0)
  session.pose.speed=7
  session.target=vec(0,-236,-351)
  const sea={surface:-.29,obstacles:new Obstacles(),floor:(_x:number,z:number)=>
    -255+244*Math.exp(-(((z+165)/26)**2))}
  pilot.start('course',session)
  let highest=-Infinity
  const input={session,sea,survey,drift:vec(),animals:[]}
  for(let i=0;i<3700 && pilot.mode;i++){
    session.time+=1/30
    const command=pilot.tick(input,1/30)
    motion.move(sea,session.pose,command,vec(),1/30)
    highest=Math.max(highest,session.pose.p.y)
    assert(free(sea,session.pose.p,.29))
    assert(Math.abs(session.pose.p.x)<6)
  }
  assert(highest>-11)
  assert(pilot.arrived)
  assert(distance(session.pose.p,session.target)<1.5)
  assert.equal(session.samples.length,0)
})
