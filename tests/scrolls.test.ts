import { test } from 'node:test'
import assert from 'node:assert/strict'
import { MeshoptDecoder } from '../vendor/meshopt_decoder.module.js'
import { sculpture } from '../art/bounds.mjs'
import { STRIDE } from '../src/geometry/mesh.ts'
import { scrolls } from '../src/geometry/scrolls.ts'
import { vec } from '../src/core/math.ts'
import { envelope } from '../src/world/envelope.ts'
import { profiles } from '../src/world/profiles.ts'
import { separation, Obstacles } from '../src/world/solids.ts'
import { ground } from '../src/world/ground.ts'
import { growTile } from '../src/world/garden.ts'
import { smallGrowth, boundary, colony } from '../src/world/colonies.ts'
import { naturalBed, seedKey, OFFICIAL } from '../src/world/ocean.ts'

test('a rotated envelope contains the full sculpture, its proxies and the other tiers',async()=>{
  await MeshoptDecoder.ready
  const p=vec(63.99,-8.11,-71.97),yaw=1.802,size=1.93
  for(const [key,mesh,id] of [['whorl','duskScroll',40],['plate','duskPlate',4130]] as const) {
    const normals=profiles[key].planes.slice()
    const c=Math.cos(yaw),s=Math.sin(yaw)
    for(const pitch of [-.63,.519]) {
      const o=new Obstacles(),volume=envelope(p,profiles[key],size*.986,yaw,pitch)
      const remove=o.include([volume])
      const u=Math.cos(pitch),v=Math.sin(pitch)
      let max=-Infinity
      const probe=(x:number,y:number,z:number)=>{
        const across=v*y+u*z
        const vertex=vec(p.x+size*(c*x+s*across),p.y+size*(u*y-v*z),p.z+size*(c*across-s*x))
        max=Math.max(max,separation(volume,vertex),o.clearance(vertex))
      }
      let previous=Infinity
      for(let lod=0;lod<=2;lod++){
        sculpture(id+lod,(x:number,y:number,z:number)=>probe(.986*x,.986*y,.986*z))
        const {vertices:a,indices}=scrolls[mesh](lod)
        assert(indices.length<previous)
        previous=indices.length
        for(let i=0;i<a.length;i+=STRIDE) probe(a[i],a[i+1],a[i+2])
      }
      assert(max<=0,String(max))
      remove()
      assert.equal(o.size,0)
    }
    assert.deepEqual(profiles[key].planes,normals)
  }
})

test('the tilted colony and its root stay at the surveyed site on the shelf',()=>{
  const key=seedKey(OFFICIAL)
  const bed=ground(naturalBed(key))
  const tile=growTile(key,bed,1,-3)
  const hosts=tile.items.filter(a=>a.model==='peony' || a.model==='indigo' || a.model==='gold')
  assert(hosts.length>3 && hosts.some(a=>a.pitch>.24) && hosts.some(a=>a.pitch<-.24))
  for(const a of hosts) {
    const {p,yaw,pitch,size,foot}=a
    assert(foot && foot.pitch===pitch && foot.yaw===yaw)
    assert.equal(foot.p.x,p.x)
    assert.equal(foot.p.z,p.z)
    assert(Math.abs(foot.p.y-bed(p.x,p.z))<.053*size)
    assert(Math.abs(pitch)<Math.PI/3)
    const proxy=smallGrowth(a).model
    assert(proxy.endsWith('Scroll') || proxy.endsWith('Plate'))
    assert.equal(smallGrowth(a).size,a.size)
    if(a.fixed) {
      const solid=boundary(a)
      assert(solid && solid.form==='hull' && solid.p===p)
      const host=proxy.endsWith('Scroll')?profiles.whorl:profiles.plate
      assert.equal(solid.planes,host.planes)
      assert(tile.solids.some(h=>h.p===p))
    }
  }
  for(const [phase,model] of [[1,'duskScroll'],[2.61,'duskPlate']] as const) {
    const far={...hosts[0],model:'indigo',phase,p:vec(400,-20,0)}
    assert.equal(smallGrowth(far).model,model)
    assert(Math.abs(smallGrowth(far).size*.986-far.size*1.27)<1e-6)
  }
})

test('each folded skeleton keeps its scale, tilt and phase across the two detail bands',()=>{
  const p=vec(41,-21,-77)
  for(const [phase,base] of [[1,40],[2.61,4130]]) {
    const plant={p,model:'indigo',yaw:.923,pitch:-.271,size:1.41,tone:1.117,phase}
    const calls:number[][]=[]
    const r={
      eye:vec(),sy:.5,canvas:{height:1000},visible:()=>true,burrow:()=>{},
      assets:{plate(id:number,cut:number,offset:typeof p,yaw:number,size:number,tint:number[],pitch:number){
        assert.deepEqual(offset,p)
        assert.equal(size,plant.size*.986)
        assert.equal(yaw,plant.yaw)
        assert.equal(pitch,plant.pitch)
        assert(tint.every(k=>k>0))
        calls.push([id,Math.round(cut*100)])
        return true
      }},
    } as unknown as Parameters<typeof colony>[0]
    for(const px of [320,211,149,88,62]) {
      assert(colony(r,plant,1,(plant.size*.986*1000/px)**2))
    }
    assert.deepEqual(calls,[[base,0],[base,50],[base+1,0],[base+1,50],[base+2,0]])
  }
})
