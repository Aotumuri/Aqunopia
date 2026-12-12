import { test } from 'node:test'
import assert from 'node:assert/strict'
import { vec } from '../src/core/math.ts'
import { seedKey,naturalBed,OFFICIAL } from '../src/world/ocean.ts'
import { ground } from '../src/world/ground.ts'
import { growTile } from '../src/world/garden.ts'
import { anchorSize, forestPlant, frondLength, fronds, waterColumn } from '../src/world/kelp.ts'

const seed=seedKey(OFFICIAL)
const bed=ground(naturalBed(seed))
const garden=growTile(seed,bed,1,-3)
const giant=garden.items.filter(forestPlant)

test('established fronds attach to the bed even on a slope and fit the water column',()=>{
  assert(giant.length>=20)
  for(const a of giant) {
    const {x,y,z}=a.p
    assert(Math.abs(y+.31-bed(x,z))<1e-6)
    const reach=frondLength(a,1.085)
    const base=y+.31+.243*anchorSize(a)
    assert(reach>0)
    assert(base+reach<-.18 && base+reach<=garden.hi)
    assert.equal(waterColumn(seed,vec(x,-.4,z),bed),waterColumn(seed,a.p,bed))
  }
  assert.equal(waterColumn(seed,vec(0,-5,0),bed),0)
})

test('the canopy remains detailed when the holdfast is far beneath the eye',()=>{
  const a=giant.find(a=>a.size>14)!
  const calls=[]
  const renderer={
    eye:vec(a.p.x,a.p.y+frondLength(a)-.7,a.p.z),sy:.62,canvas:{height:960},
    assets:{plant(id,p,yaw,size,tint,flex){calls.push({id,p,yaw,size,tint,flex});return true}},
    visible:()=>true,
  }
  assert(fronds(renderer,a,1,1))
  const tall=calls.filter(o=>o.flex)
  assert(tall.some(o=>o.id===70||o.id===80))
  assert(tall.length>=3)
  assert(tall.every(o=>o.size>0 && o.p.y<0 && o.tint.every(Number.isFinite)))
  assert(new Set(tall.map(o=>o.yaw)).size===tall.length)
  calls.length=0
  renderer.visible=()=>false
  assert(fronds(renderer,a,1,1))
  assert.equal(calls.length,0)
})
