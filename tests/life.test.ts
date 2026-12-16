import assert from 'node:assert/strict'
import { test } from 'node:test'
import { vec, distance, length, heading, inclination, scale } from '../src/core/math.ts'
import { animals } from '../src/geometry/animals.ts'
import { swimmers } from '../src/geometry/fish.ts'
import { validate } from '../src/geometry/mesh.ts'
import { Pelagic } from '../src/life/pelagic.ts'
import { advance } from '../src/life/behavior.ts'
import { species } from '../src/life/species.ts'
import { MAX_LIFE } from '../src/life/habitats.ts'
import { ground } from '../src/world/ground.ts'
import { naturalBed, OFFICIAL, seedKey } from '../src/world/ocean.ts'
import { block, free, Obstacles } from '../src/world/solids.ts'
import { Grove } from '../src/world/grove.ts'

test('every occupied niche has a finite model in all tiers', () => {
  const makers = {...swimmers,...animals}
  assert.deepEqual(Object.keys(makers).sort(),Object.keys(species).sort())
  for (const [key,make] of Object.entries(makers)) {
    for(let i=0;i<3;i++) assert(validate(make(i)),key+' '+i)
  }
})

function setup() {
  const key = seedKey(OFFICIAL)
  const eye = vec(0,-5.7,0)
  const space = {floor:ground(naturalBed(key)),obstacles:new Obstacles(),surface:-.35}
  const plant = new Grove(key,space.floor,space.obstacles)
  for(let i=0;i<36;i++) plant.update(eye)
  space.obstacles.include([block(vec(0,-5,-14),vec(5,2,.1))])
  const sea = new Pelagic(key,space,{})
  sea.refresh(eye,0)
  return {sea,eye,space}
}

test('a reef shoal swims, steers around solids and tolerates close inspection', () => {
  const {sea,eye,space} = setup()
  assert(sea.animals.length>40 && sea.animals.length<=MAX_LIFE)
  const a = sea.animals.find(f=>f.kind==='anthias')!
  const first = {...a.p}
  const probe = {...a.p}
  let clipped = 0
  for(let i=1;i<=210;i++){
    sea.step(i<34 ? probe : eye,i/30,1/30,false)
    if (i===18) assert(distance(a.p,probe)>.34)
    for(const fish of sea.animals) {
      assert(Number.isFinite(length(fish.velocity)))
      if(!free(space,fish.p,fish.radius)) clipped++
    }
  }
  assert(distance(a.p,first)>.4)
  assert.equal(clipped,0)
})

test('near swimmers cannot pivot in one step even when steering reverses',()=>{
  const {sea,eye,space}=setup()
  const c={space,eye,drift:vec(),sun:1,time:3,gentle:false}
  for(const [kind,yaw,pitch] of [
    ['tang',4.15,2.28],['ray',.71,.35],['chromis',4.15,2.28],['wrasse',4.15,2.28],
  ] as const) {
    const a=sea.animals.find(f=>f.kind===kind)!
    assert(a)
    const initial=a.beat
    a.next=scale(a.velocity,-1)
    a.next.y=.3
    for(let i=0;i<20;i++) {
      const v=a.velocity
      const dt=i%2?.019:.05
      const beat=a.beat
      advance(a,c,dt)
      const delta=heading(a.velocity)-heading(v)
      assert(Math.abs(Math.atan2(Math.sin(delta),Math.cos(delta)))<=dt*yaw+1e-6)
      assert(Math.abs(inclination(a.velocity)-inclination(v))<=dt*pitch+1e-6)
      assert(a.beat>beat && Number.isFinite(a.bank))
    }
    assert(a.beat>initial+.5)
  }
})

test('the initial stock is immediately visible when restoring late in a cycle',()=>{
  const {eye,space}=setup()
  const sea=new Pelagic(seedKey(OFFICIAL),space,{})
  sea.refresh(eye,1283)
  assert.ok(sea.animals.length>0 && sea.animals.every(a=>1283-a.born>1.13))
})

test('population losses persist only until local recruitment', () => {
  const {sea,eye} = setup()
  const key = sea.animals[0].key
  sea.losses[key] = 800
  sea.refresh(eye,20)
  assert(!sea.animals.some(a=>a.key===key))
  sea.refresh(eye,801)
  assert(!Object.hasOwn(sea.losses,key))
  assert(sea.animals.some(a=>a.key===key))
})

test('a passing giant stays in sight after its home cell leaves the camera neighborhood',()=>{
  const space={floor:()=>-1400,obstacles:new Obstacles(),surface:0}
  const water=new Pelagic(seedKey(OFFICIAL),space,{})
  let reef=vec(0,-560,0)
  for(let i=0;i<60;i++){
    reef=vec(i*301,-560,0)
    water.refresh(reef,0)
    if(water.animals.some(a=>a.kind==='veil')) break
  }
  const a=water.animals.find(a=>a.kind==='veil')!
  assert(a)
  const {x,y,z}=a.nest.p
  a.p=vec(x+49,y,z)
  a.beat=2.611
  const eye=vec(x+112,y,z)
  water.refresh(eye,12)
  assert.equal(water.animals.find(b=>b.key===a.key),a)
  assert(water.animals.length<=MAX_LIFE)
  water.refresh(a.nest.p,24)
  assert.deepEqual(water.animals.filter(b=>b.key===a.key),[a])
  water.losses[a.key]=80
  water.refresh(eye,36)
  assert(!water.animals.includes(a))
  water.refresh(a.nest.p,96)
  assert(water.animals.some(b=>b.key===a.key))
  water.refresh(vec(x+400,y,z),108)
  assert(!water.animals.some(b=>b.key===a.key))
})

test('a full shoal leaves a slot for an approaching giant outside its home cell',()=>{
  const space={floor:()=>-1490,obstacles:new Obstacles(),surface:0}
  const life=new Pelagic(seedKey(OFFICIAL),space,{})
  life.refresh(vec(-550,-454,370),36)
  const giant=life.animals.find(a=>a.kind==='veil')!
  assert(giant)
  const eye=vec(-507,-528,310)
  assert(distance(eye,giant.nest.p)>95)
  const fresh=new Pelagic(seedKey(OFFICIAL),space,{})
  fresh.refresh(eye,41)
  assert.equal(fresh.animals.length,MAX_LIFE)
  const nearest=fresh.animals.reduce((a,b)=>distance(eye,a.p)<distance(eye,b.p)?a:b)
  life.refresh(eye,41)
  assert.equal(life.animals.length,MAX_LIFE)
  assert(life.animals.includes(giant))
  assert(life.animals.some(a=>a.key===nearest.key))
  assert.equal(new Set(life.animals.map(a=>a.key)).size,MAX_LIFE)
})
