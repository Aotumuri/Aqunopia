import { test } from 'node:test'
import assert from 'node:assert/strict'
import { load, meshes, swimmer, T } from '../tools/skins.mjs'
import { turningRadius } from '../src/life/habitats.ts'
import { idol } from '../src/geometry/idol.ts'
import { STRIDE, validate } from '../src/geometry/mesh.ts'

const reserve=turningRadius('butterfly',1)

for(let tier=0;tier<3;tier++) {
  test('the long dorsal spine moves within the swept volume at tier '+tier,async()=>{
    const id=250+tier
    const source=await load(id)
    let bytes=0
    const a=swimmer(source,id,n=>bytes+=n)
    const parts=meshes(a.obj)
    assert.deepEqual(parts.map(p=>p.material.name),['m45','m01','m46','m47','m48'])
    assert(parts.every(p=>p.skeleton===parts[0].skeleton))
    assert.equal(parts[0].skeleton.bones.length,23)
    const {position}=parts[1].geometry.attributes
    let end=0
    for(let i=1;i<position.count;i++) if(position.getX(i)<position.getX(end)) end=i
    assert(position.getX(end)<-.83)
    const tip=[],v=new T.Vector3()
    const pose=(t:number,bank:number,pitch:number)=>{
      a.pose({x:0,y:0,z:0},0,pitch,1,{beat:3*t,bank,effort:1.61,breath:2*t})
      a.obj.updateMatrixWorld(true)
    }
    for(let i=0;i<24;i++){
      const t=i*Math.PI/12
      pose(t,i%3?-.49:.49,i%2?.63:-.63)
      for(const m of parts) for(let j=0;j<m.geometry.attributes.position.count;j++){
        const p=m.getVertexPosition(j,v).applyMatrix4(m.matrixWorld)
        assert(p.lengthSq()<reserve*reserve)
      }
      pose(t,0,0)
      tip.push(parts[1].getVertexPosition(end,v).z)
    }
    assert(Math.max(...tip)-Math.min(...tip)>.028)
    pose(0,0,0)
    assert(Math.abs(parts[1].getVertexPosition(end,v).z-tip[0])<1e-6)
    a.dispose()
    assert.equal(bytes,0)
  })

  test('instanced idol has a continuous body and long filament at tier '+tier,()=>{
    const small=idol(tier)
    assert(validate(small))
    const p=small.vertices
    let min=0,max=0
    for(let i=0;i<p.length;i+=STRIDE) {
      min=Math.min(min,p[i])
      max=Math.max(max,p[i])
      assert(Math.hypot(p[i],p[i+1],p[i+2])<reserve)
      assert.equal(p[i+13],8)
    }
    assert(min<-.83 && max>.48)
  })
}
