import assert from 'node:assert/strict'
import { test } from 'node:test'
import { ground } from '../src/world/ground.ts'
import { growTile,nursery } from '../src/world/garden.ts'
import { habitat,naturalBed,OFFICIAL,seedKey } from '../src/world/ocean.ts'
import { separation } from '../src/world/solids.ts'
import { offset } from '../src/core/math.ts'

const seed=seedKey(OFFICIAL)
const bed=ground(naturalBed(seed))
const patches=[[-23,15],[-21,1],[-19,-15],[-21,23]]

test('glass sponges contact all three feet and have open water above the crown',()=>{
  let count=0
  for(const [tx,tz] of patches) {
    const sites=nursery(seed,bed)
    const houses=[]
    for(let i=tx-2;i<=tx+2;i++) for(let j=tz-2;j<=tz+2;j++) houses.push(sites.tile(i,j))
    const rocks=houses.flatMap(g=>g.items.filter(q=>q.model==='pillar' || q.model==='boulder'))
    for(let i=tx-1;i<=tx+1;i++) for(let j=tz-1;j<=tz+1;j++) {
      const {items,solids}=sites.tile(i,j)
      for(const {model,p,size,yaw} of items) {
        if(model!=='basket') continue
        count++
        assert(p.y< -153 && habitat(seed,p.x,p.z,p.y+.021).heat<.41)
        assert(rocks.every(r=>Math.hypot(r.p.x-p.x,r.p.z-p.z)>1.43*r.size+.54*size))
        const hull=solids.find(q=>q.p===p)
        assert(hull && separation(hull,offset(p,0,.3*size,0))<0)
        const c=Math.cos(yaw),s=Math.sin(yaw)
        for(const [x,y,z] of [[-.054,-.087,.021],[.112,-.037,-.142],[.091,-.029,.149]]) {
          const level=bed(p.x+(x*c+z*s)*size,p.z+(z*c-x*s)*size)
          assert(level>=p.y+y*size)
        }
      }
    }
  }
  assert(count>1)
})

test('a cached neighbouring bed never depends on travel order or eviction',()=>{
  const sites=nursery(seed,bed)
  const first=growTile(seed,bed,-23,15)
  assert(first.items.some(p=>p.model==='basket'))
  for(let i=-20;i<36;i++) sites.tile(i,15)
  for(let j=16;j>=14;j--) sites.tile(-24,j)
  assert.deepEqual(first,sites.tile(-23,15))
  sites.clear()
  assert.deepEqual(first,sites.tile(-23,15))
})
