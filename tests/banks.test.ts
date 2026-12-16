import { test } from 'node:test'
import assert from 'node:assert/strict'
import { createHash } from 'node:crypto'
import { nursery } from '../src/world/garden.ts'
import { ground } from '../src/world/ground.ts'
import { habitat, naturalBed, seedKey } from '../src/world/ocean.ts'
import { envelope } from '../src/world/envelope.ts'
import { profiles } from '../src/world/profiles.ts'
import { separation } from '../src/world/solids.ts'
import { outermost } from '../src/world/limestone.ts'
import { dist2, scale, sub, vec } from '../src/core/math.ts'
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
  const recruits=createHash('sha256')
  let count=0
  for(const [name,x,z] of banks) {
    const seed=seedKey(name),pool=nursery(seed,ground(naturalBed(seed)))
    for(let a=x-2;a<=x+2;a++) for(let b=z-2;b<=z+2;b++) {
      for(const item of pool.tile(a,b).items) {
        const {model,p,size,yaw,phase}=item
        const field=[p.x,p.y,p.z,size,yaw,phase].map(v=>Math.round(v*10000))
        digest.update([name,a,b,model,...field].join(',')+'\n')
        for(const bush of item.bushes??[]) {
          const {size,yaw,pitch,color}=bush
          recruits.update([name,a,b,phase,size,yaw,pitch,...color].map(x=>
            typeof x==='number'?Math.round(x*1e6):x).join(',')+'\n')
        }
        count++
      }
    }
  }
  assert.equal(count,42610)
  // Retain the identity, size and bearing of every small colony
  // observed on these ledges at 25db7a5. The root follows the relief.
  assert.equal(recruits.digest('hex'),'6d24ea9b9b0c4a154f17f3fe1f158365bd3cc94a05c6ccd7b677f5f4efd573b9')
  assert.equal(digest.digest('hex'),'d5a4e7420937d2012cd9b40a3e522311b8416a89b031a6880726fd1e1fb7108a')
})

test('the visible rock reaches every stalk and leaves the crown exposed',()=>{
  let total=0
  for(const [name,x,z] of banks) {
    const seed=seedKey(name),pool=nursery(seed,ground(naturalBed(seed)))
    for(let a=x-1;a<=x+1;a++) for(let b=z-1;b<=z+1;b++) {
      for(const item of pool.tile(a,b).items) {
        const all=item.bushes
        if(!all?.length) continue
        const c=Math.cos(item.yaw),s=Math.sin(item.yaw)
        for(const [i,g] of all.entries()) {
          const {size,p,center,yaw,pitch,support}=g
          const d=sub(p,item.p),turn=yaw-item.yaw
          const axis=vec(Math.sin(pitch)*Math.sin(turn),Math.cos(pitch),Math.sin(pitch)*Math.cos(turn))
          const base=scale(vec(c*d.x-s*d.z,d.y,s*d.x+c*d.z),1/item.size)
          const ratio=size/item.size
          const contact=outermost(support.seed,base,axis,.29*ratio)/ratio
          assert(contact>.022 && contact<.083,'unseated stem or hidden crown')
          assert(all.slice(0,i).every(other=>dist2(other.center,center)>=(.137*(other.size+size))**2))
          total++
        }
      }
    }
  }
  assert(total>1000)
})

test('a solitary seat survives crowding by more adaptable neighbours',()=>{
  for(const [name,x,z,id,count,size] of [
    ['Shoal55',1,-1,1.0692237144194687,8,.6871636845455147],
    ['Shoal69',-2,-2,.8376914150841384,16,1.4757029147372023],
  ] as const) {
    const seed=seedKey(name),pool=nursery(seed,ground(naturalBed(seed)))
    const hosts=pool.tile(x,z).items.find(item=>item.phase===id)?.bushes
    assert.equal(hosts?.length,count)
    assert(hosts?.some(b=>b.size===size))
    for(const a of hosts) for(const b of hosts)
      if(a!==b) assert(dist2(a.center,b.center)>=(.137*(a.size+b.size))**2)
  }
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
      assert(!mask(tissue.p))
      assert.equal(tissue.p.x,item.foot?.p.x)
      assert.equal(tissue.p.z,item.foot?.p.z)
      assert(Math.hypot(tissue.p.x-p.x,tissue.p.z-p.z)<=.241001)
      assert.equal(tissue.model,item.model)
      const shot=gardenSubjects(vec(),[item],[])
      assert.deepEqual(shot[0].p,{...tissue.p,y:tissue.p.y+.35*tissue.size})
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
