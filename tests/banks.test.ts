import { test } from 'node:test'
import assert from 'node:assert/strict'
import { createHash } from 'node:crypto'
import { nursery } from '../src/world/garden.ts'
import { ground } from '../src/world/ground.ts'
import { habitat, naturalBed, seedKey } from '../src/world/ocean.ts'
import { envelope } from '../src/world/envelope.ts'
import { profiles } from '../src/world/profiles.ts'
import { separation } from '../src/world/solids.ts'
import { vec } from '../src/core/math.ts'
import { sculpture } from '../art/bounds.mjs'
import { MeshoptDecoder } from '../vendor/meshopt_decoder.module.js'
import { deposits } from '../src/geometry/deposits.ts'
import { garden } from '../src/geometry/garden.ts'
import { STRIDE } from '../src/geometry/mesh.ts'
import { gardenSubjects } from '../src/explore/garden-subjects.ts'

const banks=[
  ['Aqunopia',19,5],['Kuroshio',-14,3],['Bora',9,-3],['Pacifica',2,8],['Oki',-12,-12],
  ['Cerulean',4,18],['Aqunopia',0,0],['Aqunopia',1,-3],['Aqunopia',31,31],['Aqunopia',121,244],
] as const

test('generation one retains offshore and opening survey stations across settlement changes',()=>{
  // Capture from ed77a94, including a shoot owned by the tile to the
  // north of the channel and a mature scroll on a steep outer bank.
  const digest=createHash('sha256')
  let count=0
  for(const [name,x,z] of banks) {
    const seed=seedKey(name),pool=nursery(seed,ground(naturalBed(seed)))
    for(let a=x-2;a<=x+2;a++) for(let b=z-2;b<=z+2;b++) {
      for(const item of pool.tile(a,b).items) {
        const {model,p,size,yaw,phase}=item
        const field=[p.x,p.y,p.z,size,yaw,phase].map(v=>Math.round(v*10000))
        digest.update([name,a,b,model,...field].join(',')+'\n')
        count++
      }
    }
  }
  assert.equal(count,42610)
  assert.equal(digest.digest('hex'),'d5a4e7420937d2012cd9b40a3e522311b8416a89b031a6880726fd1e1fb7108a')
})

test('inclined extensions share immutable planes containing every drawing tier',async()=>{
  await MeshoptDecoder.ready
  for(const model of ['marl','spar','ledge'] as const) {
    for(const pitch of [-.369,.02,.295]) {
      const p=vec(173,-14,304),yaw=1.118,size=1.324
      const hull=envelope(p,profiles[model],size,yaw,pitch)
      assert.equal(hull.planes,profiles[model].planes)
      for(const lod of [0,1,2]) {
        const v=garden[model](lod).vertices
        const c=Math.cos(yaw),s=Math.sin(yaw),a=Math.cos(pitch),b=Math.sin(pitch)
        function contains(x:number,y:number,d:number) {
          const z=b*y+a*d
          const q=vec(p.x+size*(c*x+s*z),p.y+size*(a*y-b*d),p.z+size*(c*z-s*x))
          assert(separation(hull,q)<0)
          assert((q.y-p.y)/size<.296)
        }
        for(let i=0;i<v.length;i+=STRIDE) contains(v[i],v[i+1],v[i+2])
        sculpture(deposits[model].id+lod,contains)
      }
    }
  }
})

test('an outer bank supports living tissue and excludes occupied sites in both directions',()=>{
  let n=0,changed=0,sheltered=0
  for(const [name,x,z] of banks.slice(0,6)) {
    const seed=seedKey(name),bed=ground(naturalBed(seed))
    const mask=(p:{x:number,z:number})=>Math.hypot(p.x-x*32-6,p.z-z*32-17)<5
    const a=nursery(seed,bed,mask),b=nursery(seed,bed,mask)
    const left=a.tile(x-1,z),right=a.tile(x,z)
    assert.deepEqual(right,b.tile(x,z))
    assert.deepEqual(left,b.tile(x-1,z))
    for(const plot of [left,right]) for(const item of plot.items) {
      const {p,bushes,tissue}=item
      assert(!mask(p))
      for(const chip of item.debris??[]) assert(!mask(chip.p))
      if(bushes?.length) {
        const h=habitat(seed,p.x,p.z,p.y)
        assert(h.reef>.29 && h.stress<.5)
        for(const bush of bushes) assert(!mask(bush.center))
        sheltered+=bushes.length
      }
      if(!tissue) continue
      assert.equal(tissue.p.x,p.x)
      assert.equal(tissue.p.z,p.z)
      assert.equal(tissue.model,item.model)
      const shot=gardenSubjects(vec(),[item],[])
      assert.equal(shot[0].p.y,tissue.p.y+.35*tissue.size)
      if(item.fixed) {
        assert(plot.solids.some(a=>a.p===tissue.p))
        assert(!plot.solids.some(a=>a.p===p))
      }
      if(tissue.p.y>p.y+.17) changed++
      n++
    }
  }
  assert(n>650 && changed>110 && sheltered>100)
})
