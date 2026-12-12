import assert from 'node:assert/strict'
import test from 'node:test'
import { TAU, vec } from '../src/core/math.ts'
import { envelope, turningRadius } from '../src/life/habitats.ts'
import { drive, pace, squeeze } from '../src/life/pulse.ts'
import { advance } from '../src/life/behavior.ts'
import { Pelagic } from '../src/life/pelagic.ts'
import { seedKey, OFFICIAL } from '../src/world/ocean.ts'
import { free, Obstacles } from '../src/world/solids.ts'
import { T, load, meshes, swimmer } from '../tools/skins.mjs'

test('radial squeeze, refill and drift have continuous timing and independent rates',()=>{
  assert(squeeze(0)===0 && squeeze(TAU)===0)
  assert(squeeze(.29*TAU)>.99 && squeeze(.89*TAU)===0)
  assert(drive(.139*TAU)>drive(.69*TAU) && drive(.69*TAU)>drive(0))
  assert(pace(.65,.5,0)>pace(.85,.5,0))
  assert(pace(.68,0,0)!==pace(.68,2,0))
  for(let i=-20;i<=20;i++) assert(Math.abs(squeeze(i*.19)-squeeze(i*.19+TAU))<1e-10)
})

test('reversing flow moves a drifting body without flipping it or pushing streamers into the bed',()=>{
  const sea={surface:0,floor:()=>-245,obstacles:new Obstacles()}
  const life=new Pelagic(seedKey(OFFICIAL),sea,{})
  const eye=vec(0,-231,400)
  life.refresh(eye,36)
  const a=life.animals.find(f=>f.kind==='jelly')!
  assert(a)
  const c={space:sea,eye,drift:vec(),sun:0,time:36,gentle:false}
  a.p=vec(12,-243.17,400)
  a.velocity=vec(.13,0,0)
  let yaw=Math.PI/2
  for(let i=0;i<240;i++){
    a.next=vec(i%37<13?-.148:.1,-.186,.012)
    const dt=i%3?.024:.046
    advance(a,c,dt)
    const next=a.attitude!.yaw
    assert(Math.abs(next-yaw)<=.684*dt)
    yaw=next
    assert(free(sea,envelope(a.p,a.kind,a.size),turningRadius(a.kind,a.size)-1e-7))
    assert(a.p.y-a.size*1.132>sea.floor())
  }
})

for(const id of [120,121,122]) test('packed bell closes, recovers and remains inside its swept body '+id,async()=>{
  let bytes=0
  const a=swimmer(await load(id),id,n=>{bytes+=n})
  const parts=meshes(a.obj)
  assert.equal(parts.length,4)
  assert.equal(parts[0].skeleton.bones.length,93)
  assert(parts.every(m=>m.skeleton===parts[0].skeleton))
  const o=new T.Vector3(0,envelope(vec(),'jelly',1).y,0)
  const radius=turningRadius('jelly',1)
  const v=new T.Vector3(),span=[]
  for(let i=0;i<=12;i++){
    const beat=i/12*TAU
    a.pose(vec(),0,-.19,1,{beat,effort:1.5,bank:.08,breath:beat*.7})
    a.obj.updateMatrixWorld(true)
    let r=0,bottom=0,max=0
    for(const p of parts) {
      assert(!p.material.transparent || !p.material.depthWrite)
      for(let j=0;j<p.geometry.attributes.position.count;j++){
        p.getVertexPosition(j,v).applyMatrix4(p.matrixWorld)
        max=Math.max(max,o.distanceTo(v))
        if(p.material.name==='m33') r=Math.max(r,Math.hypot(v.x,v.z))
        bottom=Math.min(bottom,v.y)
      }
    }
    assert(max<radius)
    assert(bottom<-.91)
    span.push(r)
  }
  assert(Math.max(...span)-Math.min(...span)>.061)
  assert(Math.abs(span[12]-span[0])<.009)
  a.dispose()
  assert.equal(bytes,0)
})
