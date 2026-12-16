import test from 'node:test'
import assert from 'node:assert/strict'
import { offset, vec } from '../src/core/math.ts'
import { Dive } from '../src/explore/dive.ts'
import { fresh } from '../src/state/session.ts'
import type { Renderer } from '../src/render/renderer.ts'

function survey() {
  const eye=vec(0,-3,0),world=fresh(0)
  Object.assign(world.pose,{p:eye,yaw:0,pitch:0})
  const status={screen:true,skin:true as boolean|'pending',height:780}
  const renderer={eye,canvas:status,sy:.554,reach:105,fronds:()=>[],
    visible:()=>status.screen,casts:()=>true,mesh:()=>({}),swim:()=>status.skin}
  const dive=new Dive(renderer as unknown as Renderer,world,{edition:0})
  const fish=dive.life.animals.find(a=>a.kind==='butterfly')!
  assert(fish)
  fish.born=0
  fish.p=offset(eye,0,0,-3)
  dive.life.animals=[fish]
  function frame(gentle=false,population=1) {
    dive.life.draw(dive.groups,population,gentle,36)
    return dive.focus().subject
  }
  return {eye,fish,dive,status,frame}
}

test('only a visible skin or batch becomes a journal subject, never shadow casters alone',()=>{
  const {fish,status,frame,dive}=survey()
  assert.equal(frame(),fish.kind)
  status.skin=false
  assert.equal(frame(),fish.kind)
  status.screen=false
  assert.notEqual(frame(),fish.kind)
  assert(dive.groups.groups.size>0)
  status.screen=true
  status.height=5
  assert.notEqual(frame(),fish.kind)
  status.height=780
  assert.equal(frame(),fish.kind)
  fish.born=36
  assert.notEqual(frame(),fish.kind)
})

test('a suppressed large swimmer and a pending skin do not disclose the species',()=>{
  const {fish,status,frame,eye}=survey()
  Object.assign(fish,{kind:'veil',size:10,p:offset(eye,0,0,-9)})
  assert.equal(frame(),fish.kind)
  assert.notEqual(frame(true),fish.kind)
  status.skin='pending'
  assert.notEqual(frame(),fish.kind)
  status.skin=true
  assert.equal(frame(),fish.kind)
})

test('distant school reduction and restoring full density change sightings with the image',()=>{
  const {fish,frame,eye,dive}=survey()
  dive.sea.floor=()=>-100
  Object.assign(fish,{kind:'turtle',size:1.22,phase:6,p:offset(eye,0,0,-20)})
  assert.equal(frame(),fish.kind)
  assert.notEqual(frame(false,.4),fish.kind)
  assert.equal(frame(),fish.kind)
})
