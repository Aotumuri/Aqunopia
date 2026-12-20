import assert from 'node:assert/strict'
import { test } from 'node:test'
import { vec } from '../src/core/math.ts'
import { naturalBed, OFFICIAL, seedKey } from '../src/world/ocean.ts'
import { ground } from '../src/world/ground.ts'
import { nursery, type Garden } from '../src/world/garden.ts'
import { Grove } from '../src/world/grove.ts'
import { Obstacles } from '../src/world/solids.ts'
import { anchorSize, forestPlant, frondLength } from '../src/world/kelp.ts'

const key=seedKey(OFFICIAL)
const bed=ground(naturalBed(key))
const reference=nursery(key,bed).tile(1,-3)
const forest=reference.items.filter(forestPlant)

function proposals(garden:Garden) {
  return garden.items.map(({p,model,phase,tone,yaw,size,priority})=>
    ({p,model,phase,tone,yaw,size,priority}))
}

test('open water preserves the complete seeded tile with or without a ceiling query',()=>{
  assert(forest.length>=20)
  for(const allowed of [Infinity,1]){
    const field=nursery(key,bed,undefined,(_,full)=>allowed*full)
    assert.deepEqual(field.tile(1,-3),reference)
  }
})

test('clearance starts at the tip of the holdfast and limits every later season',()=>{
  const origins=new Map(forest.map(a=>[a.p.x,a]))
  const result=nursery(key,bed,undefined,(root,full,kind)=>{
    const a=origins.get(root.x)
    if(!a || a.p.z!==root.z) return full
    assert.equal(a.model,kind)
    assert.equal(full,frondLength(a,1.085))
    assert(Math.abs(root.y-a.p.y-.31-.243*anchorSize(a))<1e-9)
    return Math.min(3,full)
  }).tile(1,-3)
  assert.deepEqual(proposals(result),proposals(reference))
  assert.deepEqual(result.solids,reference.solids)
  const crowns=result.items.filter(forestPlant)
  assert(crowns.some(a=>a.heightLimit===3))
  for(const a of crowns) {
    const parent=origins.get(a.p.x)!
    for(const m of [.915,1,1.085])
      assert.equal(frondLength(a,m),Math.min(3,frondLength(parent,m)))
  }
})

test('failed recruitment leaves no anchor and does not reroll neighbouring plants',()=>{
  const candidates=nursery(key,bed,undefined,()=>0)
  const g=candidates.tile(1,-3)
  assert.equal(g.items.some(forestPlant),false)
  assert.deepEqual(proposals(g),proposals(reference).filter(p=>!['kelp','canopy'].includes(p.model)))
  for(const {p} of forest)
    assert(!g.solids.some(v=>v.p.x===p.x && v.p.z===p.z && Math.abs(v.p.y-p.y-.31)<1e-5))
  candidates.clear()
  candidates.tile(2,-3)
  assert.deepEqual(candidates.tile(1,-3),g)
})

test('resident columns use the same reduced height as the drawing code',()=>{
  const obstacles=new Obstacles()
  const grove=new Grove(key,bed,obstacles,undefined,()=>3)
  const root=forest.find(a=>frondLength(a)>8)!.p
  const eye=vec(root.x,root.y+1,root.z)
  grove.update(eye)
  const rows=grove.columns(eye)
  assert(rows.some(a=>a.height===3))
  assert(rows.every(a=>a.height<=3))
  grove.dispose()
  assert.equal(obstacles.size,0)
})
