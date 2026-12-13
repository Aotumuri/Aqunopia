import { test } from 'node:test'
import assert from 'node:assert/strict'
import { T, load } from '../tools/skins.mjs'
import { dot, unit, vec } from '../src/core/math.ts'
import { growTile } from '../src/world/garden.ts'
import { ground } from '../src/world/ground.ts'
import { seedKey, naturalBed, OFFICIAL } from '../src/world/ocean.ts'
import { ledgePatch, outgrowth } from '../src/world/understory.ts'
import type { Solid } from '../src/world/solids.ts'
import type { Renderer } from '../src/render/renderer.ts'

const key=seedKey(OFFICIAL)
const bed=ground(naturalBed(key))
const tile=growTile(key,bed,1,-3)
const beds=tile.items.filter(a=>a.understory)
const seats=beds.flatMap(a=>a.understory!)

test('each outcrop owns a site on the collision surface and respects cleared sites',()=>{
  assert(beds.length>20)
  for(const a of beds) {
    const solids:Solid[]=[]
    assert.deepEqual(ledgePatch(a,bed,solids),a.understory)
    assert.equal(solids.length,a.understory!.filter(b=>b.size>=.903).length)
    const masked:Solid[]=[]
    const half=ledgePatch(a,bed,masked,p=>p.z>a.p.z)
    assert.deepEqual(half,a.understory!.filter(b=>b.p.z<=a.p.z))
    assert.equal(masked.length,half.filter(b=>b.size>=.903).length)
    assert.deepEqual(ledgePatch(a,bed,[],()=>true),[])
  }
  assert(!growTile(key,bed,0,-1).items.some(a=>a.understory))
  for(const {p:{x,y,z},yaw,pitch,size} of seats) {
    const rise=bed(x,z)-y
    assert(rise>=-.0121*size && rise<.0781*size)
    const a=.29*size
    const n=unit(vec(bed(x-a,z)-bed(x+a,z),2*a,bed(x,z-a)-bed(x,z+a)))
    const s=Math.sin(pitch)
    assert(dot(n,vec(s*Math.sin(yaw),Math.cos(pitch),s*Math.cos(yaw)))>.994)
  }
})

test('all packed tiers fit a common sphere with a buried centre and emergent shoots',async()=>{
  for(const id of [4010,4011,4012]) {
    const model=await load(id)
    model.updateMatrixWorld(true)
    const found=new Set()
    model.traverse((part:InstanceType<typeof T.Mesh>)=>{
      if(!part.isMesh) return
      const p=new T.Vector3()
      let min=Infinity,max=-Infinity
      const a=part.geometry.attributes.position
      for(let i=0;i<a.count;i++) {
        p.fromBufferAttribute(a,i).applyMatrix4(part.matrixWorld)
        assert(p.length()<.729)
        if(Math.hypot(p.x,p.z)<.118) min=Math.min(min,p.y)
        max=Math.max(max,p.y)
      }
      if(part.material.name==='m63') assert(min<-.15 && max>.11)
      else assert(max>.178)
      found.add(part.material.name)
    })
    assert.deepEqual(found,new Set(['m63','m64']))
  }
})

test('visible rocks share the same tilted centre during both tier transitions',()=>{
  const stem=seats[0]
  const {size,p}=stem
  for(const [span,id] of [[16,0],[38,4012],[112,4011],[143,4011],[339,4010],[400,4010]]) {
    const distance=300*size/span
    let drawn=0
    const view:Partial<Renderer>={eye:vec(p.x,p.y+distance,p.z),sy:1.,visible:()=>true}
    const r={...view,canvas:{height:600},assets:{
      budding(k:number,cut:number,v:typeof p,yaw:number,scale:number,_tint:number[],sway:boolean,pitch:number) {
        assert.equal(yaw,stem.yaw)
        assert.equal(pitch,stem.pitch)
        assert(!sway)
        assert.equal(scale,size)
        assert(Math.abs(v.y+distance)<1e-6)
        assert(cut>=0 && cut<1)
        assert.equal(cut>0,span===112 || span===339)
        drawn=k
      }
    }}
    outgrowth(r as unknown as Renderer,[stem],false)
    assert.equal(drawn,id)
  }
})

async function relief(id:number) {
  const root=await load(id)
  root.updateMatrixWorld(true)
  const ray=new T.Raycaster()
  const height:number[]=[]
  root.traverse((part:InstanceType<typeof T.Mesh>)=>{
    if(!part.isMesh || part.material.name!=='m63') return
    for(let j=-12;j<=12;j++) for(let i=-19;i<=19;i++) {
      ray.set(new T.Vector3(i/36,.9,j/36),new T.Vector3(0,-1,0))
      const hit=ray.intersectObject(part,false)[0]
      height.push(Math.max(0,hit?.point.y??0))
    }
  })
  assert.equal(height.length,975)
  return height
}

test('the exposed crown keeps its relief while crossing both projected size bands',async()=>{
  const top=await relief(4010)
  assert(top.filter(y=>y>.04).length>300)
  for(const [id,pixels] of [[4011,378],[4012,125]]) {
    const lower=await relief(id)
    const error=top.map((h,i)=>Math.abs(h-lower[i])*pixels).sort((a,b)=>a-b)
    // At the large end of each band keep the 95th percentile below
    // three pixels and RMS below one and a half on the unit model.
    assert(error[Math.floor(.95*error.length)]<3)
    assert(Math.sqrt(error.reduce((s,d)=>s+d*d,0)/error.length)<1.5)
  }
})
