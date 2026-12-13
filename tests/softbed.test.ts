import assert from 'node:assert/strict'
import test from 'node:test'
import { ground } from '../src/world/ground.ts'
import { nursery,type Plant } from '../src/world/garden.ts'
import { naturalBed,OFFICIAL,seedKey } from '../src/world/ocean.ts'

const patches=[[-23,15],[-23,14],[0,9],[4,13],[-5,32]]

test('luminous stalks settle on accessible bottom away from neighbouring stone and vents',()=>{
  for(const seed of [OFFICIAL,'Maris','潮']){
    const key=seedKey(seed),bed=ground(naturalBed(key)),field=nursery(key,bed)
    for(const [x,z] of patches){
      const obstacles:Plant[]=[]
      for(let i=x-1;i<=x+1;i++) for(let j=z-1;j<=z+1;j++){
        for(const a of field.tile(i,j).items)
          if(['boulder','pillar','vent','frost','basket'].includes(a.model)) obstacles.push(a)
      }
      const {items,solids}=field.tile(x,z)
      for(const {model,p,size} of items){
        if(model!=='bells') continue
        assert(p.y< -115)
        assert(!solids.some(s=>s.p===p))
        assert.equal(bed(p.x,p.z),p.y)
        for(const r of [-size*.32,size*.32]){
          assert(Math.abs(bed(p.x+r,p.z)-p.y)<=size*.302)
          assert(Math.abs(bed(p.x,p.z+r)-p.y)<=size*.302)
        }
        for(const a of obstacles){
          const radius=a.model==='boulder' || a.model==='pillar'?1.43:.71
          assert(Math.hypot(a.p.x-p.x,a.p.z-p.z)>=a.size*radius+size*.54)
        }
      }
    }
  }
})

test('new proposals leave glass sponges and observation keys stable across visits',()=>{
  const key=seedKey(OFFICIAL),field=nursery(key,ground(naturalBed(key)))
  const stems=(x:number,z:number)=>field.tile(x,z).items.filter(p=>p.model==='bells')
  const a=stems(-23,15),b=stems(-23,14)
  assert(a.length>0 && !a.some(v=>Math.abs(v.p.x+728.249)<.001))
  assert(b.some(v=>Math.abs(v.p.x+728.339)<.001))
  assert(field.tile(-23,15).items.some(v=>v.model==='basket'))
  for(let i=-22;i<33;i++) field.tile(i,13)
  assert.deepEqual(b,stems(-23,14))
  field.clear()
  assert.deepEqual(a,stems(-23,15))
})
