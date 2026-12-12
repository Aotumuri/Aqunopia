import assert from 'node:assert/strict'
import { test } from 'node:test'
import { vec, distance, length } from '../src/core/math.ts'
import { animals } from '../src/geometry/animals.ts'
import { swimmers } from '../src/geometry/fish.ts'
import { validate } from '../src/geometry/mesh.ts'
import { Pelagic } from '../src/life/pelagic.ts'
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
