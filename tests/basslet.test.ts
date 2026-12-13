import { test } from 'node:test'
import assert from 'node:assert/strict'
import { load, meshes, swimmer, T } from '../tools/skins.mjs'
import { turningRadius } from '../src/life/habitats.ts'
import { basslet } from '../src/geometry/basslet.ts'
import { STRIDE, validate } from '../src/geometry/mesh.ts'

const reserve=turningRadius('anthias',1)
for(const display of [false,true]) for(let tier=0;tier<3;tier++) {
  const id=(display?280:270)+tier
  test('ray groups and articulated extremities survive compression on '+id,async()=>{
    const a=swimmer(await load(id),id,()=>{})
    const parts=meshes(a.obj)
    assert.deepEqual(parts.map(p=>p.material.name),['m57','m01','m46','m58'])
    assert.equal(parts[0].skeleton.bones.length,display?17:15)
    const {uv}=parts[3].geometry.attributes
    const ranges=[25,18,5,15].map(()=>[1,0,1,0])
    for(let i=0;i<uv.count;i++) {
      const x=uv.getX(i)*4,group=Math.floor(x+.001),q=ranges[group]
      q[0]=Math.min(q[0],x-group)
      q[1]=Math.max(q[1],x-group)
      q[2]=Math.min(q[2],uv.getY(i))
      q[3]=Math.max(q[3],uv.getY(i))
    }
    for(const [i,k] of [25,18,5,15].entries()) {
      const [u,v,tip,base]=ranges[i]
      assert(Math.abs(u)<.001 && Math.abs(v-k/40)<.001)
      assert(tip<.001 && base>.999)
    }
    const {position}=parts[1].geometry.attributes
    let end=0
    for(let i=1;i<position.count;i++) if(position.getY(i)>position.getY(end)) end=i
    assert.equal(position.getY(end)>.28,display)
    const p=new T.Vector3(),wave=[]
    for(let i=0;i<16;i++){
      const t=i*Math.PI/8
      a.pose({x:0,y:0,z:0},.23,i%2?.63:-.63,1,
        {beat:3*t,bank:i%3?-.49:.49,effort:1.61,breath:2*t})
      a.obj.updateMatrixWorld(true)
      for(const m of parts) for(let j=0;j<m.geometry.attributes.position.count;j++){
        m.getVertexPosition(j,p).applyMatrix4(m.matrixWorld)
        assert(p.lengthSq()<reserve*reserve)
      }
      wave.push(parts[1].getVertexPosition(end,p).z)
    }
    if(display) assert(Math.max(...wave)-Math.min(...wave)>.023)
    a.dispose()
  })
  test('the matching distant phase stays inside its turning reserve on '+id,()=>{
    const mesh=basslet(tier,display),p=mesh.vertices
    assert(validate(mesh))
    let top=0,tail=0
    for(let i=0;i<p.length;i+=STRIDE) {
      top=Math.max(top,p[i+1])
      tail=Math.min(tail,p[i])
      assert(Math.hypot(p[i],p[i+1],p[i+2])<reserve)
      assert.equal(p[i+13],10)
    }
    assert.equal(top>.28,display)
    assert(tail<-.46)
  })
}
