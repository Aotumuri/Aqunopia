import { test } from 'node:test'
import assert from 'node:assert/strict'
import { load, meshes, swimmer, T } from '../tools/skins.mjs'

function point(obj,x:number,dorsal=false) {
  obj.updateMatrixWorld(true)
  const m=meshes(obj)[0]
  const pos=m.geometry.getAttribute('position')
  let k=-1
  for(let i=0;i<pos.count;i++) {
    if(dorsal && pos.getY(i)<.029) continue
    if(k===-1 || Math.abs(pos.getX(i)-x)<Math.abs(pos.getX(k)-x)) k=i
  }
  assert(k>=0)
  return m.getVertexPosition(k,new T.Vector3())
}

for(const id of [100,101,102,190,191,192,270,271,272,280,281,282,4000,4001,4002]) test('skinned groups share one pose only inside swimmer '+id,async()=>{
  const root=await load(id)
  let bytes=0
  const make=()=>swimmer(root,id,n=>{bytes+=n})
  const a=make(),b=make()
  const skin=meshes(a.obj)[0].skeleton
  assert.equal(meshes(a.obj).length,4)
  assert(meshes(a.obj).every(m=>m.skeleton===skin && !m.frustumCulled))
  assert(meshes(b.obj).every(m=>m.skeleton!==skin))
  assert.equal(bytes,2*skin.boneTexture.image.data.byteLength)
  const rest=point(b.obj,-.32)
  const motion={beat:3.1,effort:.88,bank:.22,breath:.31}
  const pose=beat=>a.pose({x:8,y:3,z:1},.11,.21,.34,{...motion,beat})
  pose(0)
  const start=point(a.obj,-.32)
  pose(Math.PI)
  const end=point(a.obj,-.32)
  assert(start.distanceTo(end)>.02)
  assert(point(b.obj,-.32).distanceTo(rest)<1e-6)
  assert(point(a.obj,.43,id>=4000).distanceTo(point(root,.43,id>=4000))<1e-5)
  pose(0)
  assert(point(a.obj,-.32).distanceTo(start)<1e-6)
  a.dispose()
  assert(!skin.boneTexture)
  b.dispose()
  assert.equal(bytes,0)
})

for(const id of [110,111,112]) test('reef ray wings rise symmetrically and lag at the tips '+id,async()=>{
  const root=await load(id)
  let bytes=0
  const actor=swimmer(root,id,n=>{bytes+=n})
  const m=meshes(actor.obj)[0]
  const position=m.geometry.getAttribute('position')
  function station(x:number,z:number) {
    let k=0,best=Infinity
    for(let i=0;i<position.count;i++) {
      const diff=(position.getX(i)-x)**2+(position.getZ(i)-z)**2
      if(diff<best) { best=diff;k=i }
    }
    return ()=>m.getVertexPosition(k,new T.Vector3())
  }
  const tip=station(-.192,1),other=station(-.192,-1),shoulder=station(0,.411)
  const center=station(0,0)
  const axis=[],wing=[],peaks=[]
  const origin=center()
  for(let i=0;i<48;i++) {
    const beat=i*2*Math.PI/48
    actor.pose({x:0,y:0,z:0},0,0,1,{beat,effort:1,bank:0,breath:0})
    actor.obj.updateMatrixWorld(true)
    const right=tip(),left=other()
    assert(center().distanceTo(origin)<1e-5)
    assert(Math.abs(right.y-left.y)<.002)
    assert(Math.abs(right.z+left.z)<.002)
    assert(Math.abs(right.z)<=1.04 && Math.abs(right.z)>.52)
    axis.push(shoulder().y)
    wing.push(right.y)
    peaks.push(right.distanceTo(origin))
  }
  assert(Math.max(...peaks)<1.13)
  assert(Math.max(...wing)>.35 && Math.min(...wing)<-.21)
  assert(wing.indexOf(Math.max(...wing))>axis.indexOf(Math.max(...axis)))
  const line=meshes(actor.obj).find(o=>o.geometry.getAttribute('position').array.some(
    (value:number,i:number)=>i%3===0 && value<-1.25))
  const positions=line.geometry.getAttribute('position')
  let last=0
  for(let i=1;i<positions.count;i++)
    if(positions.getX(i)<positions.getX(last)) last=i
  for(const pitch of [-.41,.41]) {
    actor.pose({x:0,y:0,z:0},0,pitch,1,{beat:0,effort:1,bank:0,breath:0})
    actor.obj.updateMatrixWorld(true)
    const tail=line.getVertexPosition(last,new T.Vector3()).applyMatrix4(line.matrixWorld)
    assert(Math.abs(tail.y)<.32,'tail should not track full body pitch')
  }
  actor.dispose()
  assert.equal(bytes,0)
})
