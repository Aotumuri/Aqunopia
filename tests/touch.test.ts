import { test } from 'node:test'
import assert from 'node:assert/strict'
import { vec, length } from '../src/core/math.ts'
import { fresh } from '../src/state/session.ts'
import { manual } from '../src/explore/motion.ts'
import { TouchSwim, reach } from '../src/ui/touch.ts'

test('a tap can restore a clean view while tremor leaves navigation alone',()=>{
  for(const left of [true,false]) {
    const t=new TouchSwim()
    assert.equal(t.press(7,20,70,left),true)
    assert.equal(t.move(7,22,72),undefined)
    assert.equal(t.move(7,26,72),undefined)
    assert.equal(length(t.thrust),0)
    assert.equal(t.release(7),true)
    assert.equal(t.release(7),false)
    t.press(7,20,70,left)
    assert(t.move(7,30,70))
    t.move(7,20,70)
    assert.equal(t.release(7),false)
  }
})

test('opposite swipes keep their roles and release independently',()=>{
  const t=new TouchSwim()
  t.press(1,35,160,true)
  t.press(2,300,220,false)
  assert.deepEqual(t.move(1,350,160),{dx:0,dy:0})
  assert.deepEqual(t.move(2,120,200),{dx:-180,dy:-20})
  assert.deepEqual(t.move(2,117,209),{dx:-3,dy:9})
  assert.equal(t.thrust.x,1)
  assert.equal(t.release(2),false)
  assert.equal(t.thrust.x,1)
  t.move(1,35,160-reach)
  assert.equal(t.thrust.z,1)
  assert.equal(t.release(1),false)
  assert.deepEqual(t.thrust,vec())
})

test('two travel fingers control vertical thrust without a jump on handoff',()=>{
  const t=new TouchSwim()
  t.press(10,80,220,true)
  t.move(10,74,180)
  assert(t.thrust.z>0)
  t.press(12,30,125,true)
  assert(t.vertical)
  assert.deepEqual(t.thrust,vec())
  assert(!t.press(13,50,84,true))
  assert.equal(t.move(10,104,180),undefined)
  t.move(12,10,125+reach)
  assert(t.thrust.y<0)
  t.move(10,124,180+reach)
  assert.equal(t.thrust.y,-1)
  t.move(10,88,180-reach)
  t.move(12,10,125-reach)
  assert.equal(t.thrust.y,1)
  assert.equal(t.release(10),false)
  assert.equal(t.vertical,false)
  assert.deepEqual(t.thrust,vec())
  assert.equal(t.move(12,10,125-reach+4),undefined)
  t.move(12,10,125)
  assert.equal(t.thrust.z,-1)
  t.press(14,256,100,false)
  assert(!t.press(15,276,90,false))
  const command=t.thrust
  t.clear()
  assert.deepEqual(command,vec())
  assert.equal(t.move(12,10,0),undefined)
  assert.equal(t.move(14,148,100),undefined)
  assert.equal(t.release(14),false)
})

test('short swipes give proportional thrust and combined input stays bounded',()=>{
  const {pose}=fresh(8)
  pose.pitch=pose.yaw=0
  const t=new TouchSwim()
  t.press(1,30,70,true)
  t.move(1,30,40)
  const {direction,speed}=manual(new Set(),pose,.1,t.thrust)
  assert(Math.abs(direction.z+23/(reach-7))<1e-7)
  assert.equal(speed,pose.speed)
  t.move(1,110,0)
  assert(Math.abs(length(t.thrust)-1)<1e-7)
  const hybrid=manual(new Set(['KeyD','KeyE','KeyW']),pose,.1,t.thrust)
  assert(Math.abs(length(hybrid.direction)-1)<1e-7)
})
