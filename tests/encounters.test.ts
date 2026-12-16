import test from 'node:test'
import assert from 'node:assert/strict'
import { distance, heading, offset, sub, vec, type Vec } from '../src/core/math.ts'
import { Dive } from '../src/explore/dive.ts'
import { encounter, intimidating, represented } from '../src/life/encounters.ts'
import { fresh, settings } from '../src/state/session.ts'
import { free } from '../src/world/solids.ts'
import type { Batches } from '../src/render/batches.ts'
import type { Renderer } from '../src/render/renderer.ts'

function coast(kind:'veil'|'sleeper',home:Vec) {
  const world=fresh(0),options=settings('ja')
  world.pose.p=home
  world.time=36
  const dive=new Dive({sx:1,sy:.66} as Renderer,world,{edition:0})
  const visitor=dive.life.animals.find(a=>a.kind===kind)!
  assert(visitor)
  const eye=offset(visitor.p,0,0,Math.min(10,.97*visitor.size))
  assert(free(dive.sea,eye,.32))
  world.pose.p=eye
  world.pose.yaw=heading(sub(visitor.p,eye))
  dive.pilot.start('life',world)
  const tick=(gentle:boolean,population:number)=>{
    options.gentle=gentle
    options.tuning.population=population
    dive.step(1/60,new Set(),options)
    // Accept every mesh and orientation to isolate the visibility decisions
    // common to planning, viewing and recording, before frustum culling.
    const r={eye:dive.position,canvas:{height:780},sy:.66,reach:166,swim:()=>true,visible:()=>true}
    dive.life.draw({r,add:()=>true} as unknown as Batches,population,gentle,world.time)
    if(dive.pilot.focus) assert(dive.life.sightings.includes(dive.pilot.focus))
    return dive.pilot.focus
  }
  return {dive,visitor,tick,world}
}

for(const [kind,home] of [['veil',vec(-550,-454,370)],['sleeper',vec(437,-10,-60)]] as const) {
  test('encounter and density changes release an obscured '+kind+' on the first tick',()=>{
    const {dive,visitor,tick,world}=coast(kind,home)
    assert.equal(tick(false,1),visitor)
    const selected=tick(true,1)
    assert(selected && !intimidating(selected))
    assert(!dive.life.sightings.includes(visitor))
    assert(dive.life.animals.includes(visitor))
    const next=tick(true,.32)
    if(next) assert(!intimidating(next))
    else assert(dive.pilot.goal)
    assert.equal(dive.pilot.mode,'life')
    assert(dive.life.sightings.length>0)
    const at=dive.position
    tick(false,1)
    assert(distance(at,dive.position)<.25)
    assert(free(dive.sea,dive.position,.2899))
    assert.deepEqual(world.stock,{})
    dive.dispose()
  })
}

test('quiet calls follow the approach envelope while ordinary swimmers stay available',()=>{
  const {dive,visitor:a}=coast('veil',vec(-550,-454,370))
  assert.equal(encounter(a,a.size,false),1)
  assert.equal(encounter(a,a.size,true),0)
  const middle=encounter(a,a.size*1.65,true)
  assert(middle>0 && middle<1)
  assert.equal(encounter(a,2*a.size,true),1)
  assert(represented(a,110,.32))
  const small=dive.life.animals.find(f=>f.kind==='lantern' && f.phase>3)!
  assert.equal(encounter(small,.3,true),1)
  assert.equal(represented(small,16,.32),true)
  assert.equal(represented(small,17,.32),false)
  const whale={...a,kind:'whale' as const,size:12,radius:1.92}
  assert.equal(encounter(whale,7,true),0)
  assert.equal(encounter(whale,20,true),1)
  dive.dispose()
})
