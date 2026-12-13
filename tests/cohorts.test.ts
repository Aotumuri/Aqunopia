import assert from 'node:assert/strict'
import { test } from 'node:test'
import { vec,offset } from '../src/core/math.ts'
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
