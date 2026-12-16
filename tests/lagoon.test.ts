import assert from 'node:assert/strict'
import { test } from 'node:test'
import { T, load, meshes, swimmer } from '../tools/skins.mjs'
import { lagoon } from '../src/geometry/lagoon.ts'
import { Mat, STRIDE, validate } from '../src/geometry/mesh.ts'
import { finRate, flexAt, thrust } from '../src/life/pectoral.ts'
import { turningRadius } from '../src/life/habitats.ts'
import { lengthAtSpawn } from '../src/life/species.ts'
import { rigs } from '../src/life/models.ts'
import { Batches } from '../src/render/batches.ts'
import { vec } from '../src/core/math.ts'

test('reef length limits include the caudal lobe and bound the escape frequency',()=>{
  for(const kind of ['wrasse','chromis'] as const) {
    const small=kind==='chromis'
    const low=lengthAtSpawn(kind,'r3#2',0)
    const high=lengthAtSpawn(kind,'r4#0',1)
    assert(high<=(small?.1:.46) && high>low && low>(small?.05:.21))
    assert(finRate(.39,low,small)>finRate(.09,low,small))
    assert(finRate(10,low,small)<2*Math.PI*(small?7:4))
  }
})

test('the instance stream carries stroke strength without changing signed bank',()=>{
  let checked=0
  const render={eye:vec(),visible:()=>true,casts:()=>false,canvas:{height:812},reach:63,sy:.61,
    mesh:()=>({}),batch(_g,data,count:number) {
      assert.equal(count,3)
      for(let k=0;k<count;k++) {
        const control=data[8*k+7],power=Math.floor(control+.5)
        assert(Math.abs(control-power-(k-1)*.49)<1e-5)
        assert(Math.abs(power/128-thrust(.7*k,true))<1/256)
        checked++
      }
    }}
  const batch=new Batches(render,{chromis:tier=>lagoon(tier,'chromis')})
  for(let k=0;k<3;k++) batch.add({model:'chromis',p:vec(0,0,3),size:.08,
    yaw:0,pitch:0,tone:1,phase:2,bank:(k-1)*.49,thrust:thrust(.7*k,true)})
  batch.flush()
  assert.equal(checked,3)
})

for(const kind of ['wrasse','chromis','surge'] as const) for(const lod of [0,1,2]) {
  const small=kind==='chromis'
  const id=rigs[kind]!.base+lod
  test('authored web, immobile orbit and flexible tip '+id,async()=>{
    const actor=swimmer(await load(id),id,()=>{})
    const parts=meshes(actor.obj),[body,,iris,fin]=parts
    assert.deepEqual(parts.map(p=>p.material.name),[small?'m73':'m72','m01','m46',small?'m75':'m74'])
    assert.equal(body.skeleton.bones.length,19)
    assert(parts.every(m=>m.skeleton===body.skeleton))
    const {uv,position}=fin.geometry.attributes
    const groups=[0,0,0,0]
    for(let i=0;i<uv.count;i++) {
      const u=uv.getX(i)*4,group=Math.floor(u+.001)
      groups[group]=Math.max(groups[group],Math.round(32*(u-group)))
    }
    assert.deepEqual(groups,small?[21,16,5,16]:[20,14,5,14])
    const q=new T.Vector3(),anchor=iris.geometry.attributes.position
    const motion=[]
    for(const effort of [.85,1.6]) {
      let tail=0,lo=1,hi=-1
      for(let j=0;j<12;j++) {
        const beat=Math.PI*j/6
        actor.pose(vec(),0,0,1,{beat,effort,bank:0,breath:beat})
        actor.obj.updateMatrixWorld(true)
        iris.getVertexPosition(0,q)
        assert(q.distanceTo(new T.Vector3().fromBufferAttribute(anchor,0))<1e-5)
        for(let i=0;i<uv.count;i++) {
          fin.getVertexPosition(i,q)
          assert(q.length()<turningRadius(small?'chromis':'wrasse',1))
          if(position.getX(i)<-.47) tail=Math.max(tail,Math.abs(q.z-position.getZ(i)))
          if(uv.getX(i)>.749 && uv.getX(i)<.821 && uv.getY(i)<.02) {
            hi=Math.max(hi,q.y)
            lo=Math.min(lo,q.y)
          }
        }
      }
      motion.push({tail,wing:hi-lo})
    }
    actor.dispose()
    const [cruise,escape]=motion
    assert(cruise.wing>.19 && cruise.wing>1.2*escape.wing)
    assert(escape.tail>2*cruise.tail && cruise.tail>.012)
  })

  test('the school uses the same fork and axial response '+id,()=>{
    const mesh=lagoon(lod,small?'chromis':'wrasse',kind==='surge')
    assert(validate(mesh) && mesh.school)
    let tail=0
    const v=mesh.vertices
    for(let i=0;i<v.length;i+=STRIDE) {
      assert.equal(v[i+13],small?13:kind==='surge'?14:12)
      for(const [j,c] of flexAt(v[i],small).entries()) assert(Math.abs(v[i+10+j]-c)<1e-6)
      if(v[i+9]===Mat.fin && v[i]<-.47) tail++
    }
    assert(tail>=2)
  })
}
