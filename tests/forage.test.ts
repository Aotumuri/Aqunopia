import { test } from 'node:test'
import assert from 'node:assert/strict'
import { vec, distance, offset } from '../src/core/math.ts'
import { appearance } from '../src/life/species.ts'
import { Pelagic } from '../src/life/pelagic.ts'
import { ranges } from '../src/life/habitats.ts'
import { feed, inspect } from '../src/life/forage.ts'
import { naturalBed, OFFICIAL, seedKey, habitat } from '../src/world/ocean.ts'
import { ground } from '../src/world/ground.ts'
import { Obstacles } from '../src/world/solids.ts'
import { Grove } from '../src/world/grove.ts'

const eye=vec(0,-5,0),home=vec(-2.7,-3.41,-13)
function region(label:string) {
  const seed=seedKey(label)
  const space={floor:ground(naturalBed(seed)),obstacles:new Obstacles(),surface:-.35}
  const grove=new Grove(seed,space.floor,space.obstacles)
  return {seed,space,grove}
}

test('shelters use immutable branching colonies regardless of approach order',()=>{
  for(const label of [OFFICIAL,'Kuroshio','Drift','Reef','Snow','Beacon']) {
    const {seed,space,grove}=region(label)
    const first=grove.refuge(home)
    assert(first && distance(first,home)<=9)
    assert(first.y>space.floor(first.x,first.z)+.92)
    grove.update(eye)
    assert.deepEqual(grove.refuge(home),first)
    for(const p of [vec(191,-6,231),vec(-92,-12,33),home]) grove.update(p)
    assert.deepEqual(grove.refuge(home),first)
    const hidden=new Grove(seed,space.floor,new Obstacles(),()=>true)
    assert.equal(hidden.refuge(home),undefined)
    const life=new Pelagic(seed,space,{},p=>grove.refuge(p))
    life.refresh(eye,36)
    const school=life.animals.filter(a=>a.key.startsWith('r3#'))
    assert(school.length>12)
    assert(school.every(a=>distance(a.p,first)<1.03))
    const other=new Pelagic(seed,space,{[school[0].key]:76},p=>grove.refuge(p))
    other.refresh(eye,36)
    assert(!other.animals.some(a=>a.key===school[0].key))
    for(const a of school.slice(1)) assert.deepEqual(other.animals.find(b=>b.key===a.key)?.p,a.p)
  }
})

test('a loss preserves the smaller phase, a threat draws pickers down toward shelter',()=>{
  const {seed,space,grove}=region(OFFICIAL)
  grove.update(eye)
  const life=new Pelagic(seed,space,{},p=>grove.refuge(p))
  life.refresh(eye,36)
  const terminal=life.animals.find(a=>a.key==='r4#0')!
  const other=life.animals.find(a=>a.key==='r4#1')!
  assert(terminal.size>other.size)
  assert.equal(appearance(terminal.kind,terminal.key),'wrasse')
  life.losses[terminal.key]=75
  life.refresh(eye,37)
  assert.equal(appearance(other.kind,other.key),'surge')
  const a=life.animals.find(f=>f.key==='r3#2')!
  a.p={...a.nest.p}
  const c={space,drift:vec(.24,0,.09),eye,time:41,sun:1,gentle:false}
  const calm=feed(a,c)
  a.danger=1
  assert(feed(a,c).y<calm.y-.35)
  const route=vec(1,0,0)
  const grazer={...other,p:vec(0,-2,0)}
  c.time=(10.5*Math.PI-other.phase)/.912
  assert(inspect(grazer,c,route).y<-.7)
  grazer.danger=1
  assert.deepEqual(inspect(grazer,c,route),route)
})

test('shelf groups use warm illuminated margins and stable slots',()=>{
  const fringe=new Set<string>()
  for(const label of [OFFICIAL,'Drift','Kuroshio','Beacon','Snow','Reef']) {
    const {seed,space}=region(label)
    for(const p of [eye,vec(-154,-31,0),vec(154,-31,0),vec(0,-31,154)]) {
      const groups=ranges(seed,space,p)
      const adjacent=ranges(seed,space,offset(p,3,0,-1))
      assert.equal(new Set(groups.map(n=>n.key)).size,groups.length)
      for(const n of groups) if(n.kind==='wrasse'||n.kind==='chromis') {
        const {x,y,z}=n.p,h=habitat(seed,x,z,y)
        assert(y>=-(n.kind==='wrasse'?12:20))
        assert(h.temperature>=18 && y>space.floor(x,z) && y-space.floor(x,z)<=10)
        const same=adjacent.find(b=>b.key===n.key)
        if(same) assert.deepEqual(n,same)
        if(n.key.endsWith('.5')) fringe.add(n.kind)
      }
    }
  }
  assert.equal(fringe.size,2)
})
