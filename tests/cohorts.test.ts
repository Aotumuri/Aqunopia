import assert from 'node:assert/strict'
import { test } from 'node:test'
import { distance,vec,offset } from '../src/core/math.ts'
import { Pelagic } from '../src/life/pelagic.ts'
import { fresh, identifier } from '../src/state/session.ts'
import { readSession } from '../src/state/validate.ts'
import { ranges } from '../src/life/habitats.ts'
import { ground } from '../src/world/ground.ts'
import { habitat, naturalBed, OFFICIAL, seedKey } from '../src/world/ocean.ts'
import { Obstacles } from '../src/world/solids.ts'

function ocean(label:string) {
  const seed=seedKey(label)
  return {seed,space:{floor:ground(naturalBed(seed)),obstacles:new Obstacles(),surface:-.35}}
}

test('a moving activation boundary keeps a stock key on one cohort',()=>{
  let checked=0
  for(const label of [OFFICIAL,'Kuroshio','Drift']) {
    const {seed,space}=ocean(label)
    for(const p of [vec(307,-18,-89),vec(0,-5,-6),vec(-302,-42,149),vec(123,-221,1024)]) {
      const first=ranges(seed,space,p)
      for(const dx of [-16,14]) {
        const second=new Map(ranges(seed,space,offset(p,dx,0,0)).map(n=>[n.key,n]))
        for(const n of first) if(second.has(n.key)) {
          checked++
          assert.deepEqual(n,second.get(n.key))
        }
      }
    }
  }
  assert(checked>400)
})

test('the chilled shelf and deep water exclude reef species after placement',()=>{
  let shelf=0,deep=0
  for(const label of [OFFICIAL,'Kuroshio','Snow','Beacon','Drift']) {
    const {seed,space}=ocean(label)
    for(const p of [vec(307,-18,-89),vec(276,-14,-54),vec(-302,-42,149),
      vec(0,-5,-6),vec(123,-221,1024),vec(-300,-454,370)]) {
      for(const n of ranges(seed,space,p)) {
        const {x,y,z}=n.p
        if(n.kind==='sleeper') {
          assert(y< -6.4)
          assert(habitat(seed,x,z,y).temperature<7)
        }
        if(y< -110) {
          assert(['jelly','lantern','veil','sleeper'].includes(n.kind))
          deep++
        } else if(habitat(seed,x,z,y).temperature<7) {
          assert(['silver','whale','jelly','lantern','sleeper'].includes(n.kind))
          if(n.kind==='silver') shelf++
        }
      }
    }
  }
  assert(shelf>50 && deep>50)
})

test('a recorded observation and a depleted cell survive a change of residents',()=>{
  const session=fresh(0)
  const {seed,space}=ocean(session.seed)
  const p=vec(307,-18,-89)
  const n=ranges(seed,space,p).find(n=>n.kind==='silver')!
  const id=n.key+'#0'
  session.stock[id]=250
  session.observations.push({id:identifier(),subject:'tang',alias:'first sighting',
    star:true,text:'',time:0,p:n.p,photo:undefined})
  const saved=readSession(JSON.parse(JSON.stringify(session)),0)
  assert.deepEqual(saved.observations,session.observations)
  const life=new Pelagic(seed,space,saved.stock)
  life.refresh(p,36)
  assert(!life.animals.some(a=>a.key===id))
  life.refresh(p,251)
  assert(life.animals.some(a=>a.key===id && a.kind==='silver'))
})

test('a basslet loss preserves companion lengths and the display slot on recruitment',()=>{
  for(const label of [OFFICIAL,'Kuroshio','Drift']) {
    const {seed,space}=ocean(label)
    const eye=vec(0,-5,0),group=new Pelagic(seed,space,{})
    const lengths=()=>new Map(group.animals.filter(a=>a.key.startsWith('r0#')).map(a=>[a.key,a.size]))
    group.refresh(eye,1)
    const original=lengths()
    assert(original.size>9 && original.has('r0#0'))
    for(const [key,n] of original) assert(key==='r0#0'?n>=.115 && n<=.15:n>=.051 && n<=.07)
    group.losses['r0#0']=3
    group.refresh(eye,2)
    assert(!lengths().has('r0#0'))
    for(const [key,n] of lengths()) assert.equal(n,original.get(key))
    group.refresh(eye,3)
    assert.equal(lengths().get('r0#0'),original.get('r0#0'))
  }
})

test('edge schools require both productive bottom and temperate midwater',()=>{
  const p=vec(41,-8,-77)
  let visits=0
  for(const label of [OFFICIAL,'Kuroshio','Drift','Beacon','Snow']) {
    const {seed,space}=ocean(label)
    const groups=ranges(seed,space,p)
    assert.equal(new Set(groups.map(n=>n.key)).size,groups.length)
    const edges=groups.filter(n=>n.key.endsWith('.4'))
    assert(edges.length)
    for(const n of edges) {
      const {x,y,z}=n.p,floor=space.floor(x,z)
      assert(n.kind==='jack' && y>floor && y<0)
      assert(habitat(seed,x,z,floor).forest>.31)
      assert(habitat(seed,x,z,y).temperature>=13)
      const reverse=ranges(seed,space,offset(n.p,3,-7,4)).find(b=>b.key===n.key)
      assert.deepEqual(reverse,n)
      visits++
    }
    for(const floor of [-3,-84])
      assert(!ranges(seed,{...space,floor:()=>floor},p).some(n=>n.key.endsWith('.4')))
  }
  assert(visits>8)
})

test('a missing slot holds its spacing without moving the other recruits',()=>{
  for(const label of [OFFICIAL,'Kuroshio','Drift','Snow']) {
    const {seed,space}=ocean(label)
    const p=vec(41,-8,-77)
    const first=new Pelagic(seed,space,{})
    first.refresh(p,36)
    const slot=first.animals.filter(a=>a.kind==='jack' && a.key.endsWith('#0'))
    assert(slot.length)
    const session=fresh(0,label)
    for(const a of slot) session.stock[a.key]=44
    const saved=readSession(JSON.parse(JSON.stringify(session)),0)
    const later=new Pelagic(seed,space,saved.stock)
    later.refresh(p,36)
    const survivors=new Map(later.animals.map(a=>[a.key,a]))
    for(const a of first.animals) if(a.kind==='jack') {
      for(const b of first.animals) if(b!==a && a.nest.key===b.nest.key)
        assert(distance(a.p,b.p)>=.44*(a.size+b.size))
      if(slot.includes(a)) assert(!survivors.has(a.key))
      else assert.deepEqual(survivors.get(a.key)?.p,a.p)
    }
    later.refresh(p,44)
    for(const a of slot) if(a.nest.key==='r7' || a.nest.key.endsWith('.4'))
      assert(later.animals.some(b=>b.key===a.key))
  }
})
