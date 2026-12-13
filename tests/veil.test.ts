import { test } from 'node:test'
import assert from 'node:assert/strict'
import { vec } from '../src/core/math.ts'
import { Pelagic } from '../src/life/pelagic.ts'
import { Obstacles } from '../src/world/solids.ts'
import { OFFICIAL, seedKey } from '../src/world/ocean.ts'
import type { Batches } from '../src/render/batches.ts'
import type { Stroke } from '../src/render/stage.mjs'
import { load, meshes, swimmer, T } from '../tools/skins.mjs'

function station(parts,name:string,x:number,y:number,z:number) {
  const m=parts.find(o=>o.material.name===name)
  const pos=m.geometry.getAttribute('position')
  let best=Infinity,k=0
  for(let i=0;i<pos.count;i++) {
    const d=(pos.getX(i)-x)**2+(pos.getY(i)-y)**2+(pos.getZ(i)-z)**2
    if(d<best) {best=d;k=i}
  }
  return ()=>m.getVertexPosition(k,new T.Vector3())
}

for(const id of [150,151,152]) test('wide swimmer bends, feeds and stays inside the turning envelope '+id,async()=>{
  const root=await load(id)
  let bytes=0
  const make=()=>swimmer(root,id,n=>{bytes+=n})
  const a=make(),b=make(),parts=meshes(a.obj),idle=meshes(b.obj)
  const skeleton=parts[0].skeleton
  assert.equal(skeleton.bones.length,56)
  assert.equal(parts.length,6)
  assert(parts.every(m=>m.skeleton===skeleton && !m.frustumCulled))
  assert(idle.every(m=>m.skeleton!==skeleton))
  assert.equal(bytes,2*skeleton.boneTexture.image.data.byteLength)
  const rest=station(idle,'m35',-.236,0,1)()
  const left=station(parts,'m35',-.236,0,-1)
  const right=station(parts,'m35',-.236,0,1)
  const arm=station(parts,'m35',.12,.06,.381)
  const jaw=station(parts,'m39',.48,-.058,0)
  const fringe=station(parts,'m36',.13,-.318,.04)
  const tail=station(parts,'m37',-.996,0,0)
  const origin=new T.Vector3()
  const wings=[],base=[],lips=[],tips=[],trailing=[]
  for(let i=0;i<64;i++) {
    const beat=Math.PI*i/32
    a.pose(origin,0,0,1,{beat,bank:0,effort:1,breath:beat})
    a.obj.updateMatrixWorld(true)
    const r=right(),l=left()
    assert(Math.abs(r.y-l.y)<.004 && Math.abs(r.z+l.z)<.004)
    wings.push(r.y)
    base.push(arm().y)
    lips.push(jaw().y)
    tips.push(fringe().z)
    trailing.push(tail().z)
    if(i%16===0) for(const m of parts) {
      const p=new T.Vector3()
      for(let j=0;j<m.geometry.getAttribute('position').count;j++)
        assert(m.getVertexPosition(j,p).applyMatrix4(m.matrixWorld).length()<1.078)
    }
  }
  assert(Math.max(...wings)>.39 && Math.min(...wings)<-.25)
  assert(wings.indexOf(Math.max(...wings))>base.indexOf(Math.max(...base)))
  const span=(arr:number[])=>Math.max(...arr)-Math.min(...arr)
  assert(span(lips)>.009 && span(tips)>.023 && span(trailing)>.12)
  assert(station(idle,'m35',-.236,0,1)().distanceTo(rest)<1e-6)
  a.dispose()
  b.dispose()
  assert.equal(bytes,0)
})

test('the complete span fades into the water without shrinking or dropping out on low density',()=>{
  const eye=vec(-550,-454,370)
  const life=new Pelagic(seedKey(OFFICIAL),{surface:0,floor:()=>-1490,obstacles:new Obstacles()},{})
  life.refresh(eye,36)
  const a=life.animals.find(a=>a.kind==='veil')!
  assert(a)
  life.animals=[a]
  a.phase=6.22
  const calls:number[][]=[]
  const r={eye,canvas:{height:780},reach:166,sy:.554,visible:()=>true,
    swim:(id:number,_p:unknown,_yaw:number,_pitch:number,size:number,motion:Stroke)=>{
      assert.equal(size,a.size)
      calls.push([id,motion.presence!])
      return true
    }}
  function draw(range:number,gentle=false) {
    a.p=vec(eye.x,eye.y,eye.z-range)
    calls.length=0
    life.draw({r} as Batches,.43,gentle,36)
    return calls[0]
  }
  assert.deepEqual(draw(20),[150,1])
  assert.equal(draw(166),undefined)
  assert(draw(160)[1]<draw(150)[1] && draw(150)[1]<draw(135)[1])
  assert.equal(draw(a.size,true),undefined)
  assert(draw(1.55*a.size,true)[1]<1)
  a.born=35.42
  assert(draw(35)[1]>.5 && draw(35)[1]<.6)
})

test('contrast fades keep opaque depth and leave other animals unchanged',async()=>{
  const source=await load(152)
  const a=swimmer(source,152,()=>{}),b=swimmer(source,152,()=>{})
  const p=meshes(a.obj),q=meshes(b.obj)
  const pose=(presence:number)=>a.pose(vec(),0,0,1,{beat:.7,bank:0,breath:1,effort:1,presence})
  pose(.31)
  const copies=p.map(m=>m.material)
  assert(p.every((m,i)=>m.material!==q[i].material && m.material.opacity===.31 &&
    !m.material.transparent && m.material.depthWrite && q[i].material.opacity===1))
  pose(1)
  assert(p.every((m,i)=>m.material===q[i].material))
  pose(.42)
  assert(p.every((m,i)=>m.material===copies[i] && m.material.opacity===.42))
  let freed=0
  for(const m of copies) m.addEventListener('dispose',()=>freed++)
  a.dispose()
  assert.equal(freed,copies.length)
  b.dispose()
})
