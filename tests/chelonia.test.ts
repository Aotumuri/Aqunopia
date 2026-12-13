import { test } from 'node:test'
import assert from 'node:assert/strict'
import { load, meshes, swimmer, T } from '../tools/skins.mjs'
import { flipperRate, paddling } from '../src/life/paddling.ts'
import { radius, turningRadius } from '../src/life/habitats.ts'
import { rigs } from '../src/life/models.ts'
import { turtle } from '../src/geometry/turtle.ts'
import { STRIDE, validate } from '../src/geometry/mesh.ts'

const extent=turningRadius('turtle',1)
const rig=rigs.turtle!

test('separate stroke frequency, recovery and thrust for the reef turtle',()=>{
  const slow=flipperRate(.15,1.1),cruise=flipperRate(.47,1.04)
  assert(slow<cruise && cruise<flipperRate(.78,.92))
  assert(cruise>1.4 && cruise<2.)
  const angles=(beat:number)=>{
    const out:number[][]=[]
    paddling((j,...a)=>{out[j]=a},{beat,bank:0,effort:1.42,breath:2},0)
    return out
  }
  assert(angles(.1)[10][0]<0 && angles(2.1)[10][0]>0)
  assert(angles(1)[12][2]<0 && angles(4)[12][2]>0)
  const a=angles(0),b=angles(2*Math.PI-1e-5)
  for(const i of [10,11,12,13,14,15,16,17])
    for(let j=0;j<3;j++) assert(Math.abs(a[i][j]-b[i][j])<.0001)
  assert.equal(rig.banked,true)
  assert(rig.radius>=extent)
})

for(let tier=0;tier<3;tier++){
  test('the stroke stays within the clearance and the paddle has vertical travel at tier '+tier,async()=>{
    const id=rig.base+tier
    let memory=0
    const animal=swimmer(await load(id),id,n=>memory+=n)
    const m=meshes(animal.obj)
    assert.deepEqual(m.map(p=>p.material.name),['m49','m53','m46','m50','m51','m52'])
    assert(m.every(p=>p.skeleton===m[0].skeleton))
    assert.equal(m[0].skeleton.bones.length,16)
    const flipper=m[5],pos=flipper.geometry.attributes.position
    let k=0
    for(let i=1;i<pos.count;i++) if(pos.getZ(i)>pos.getZ(k)) k=i
    const p=new T.Vector3(),tip:number[]=[]
    const set=(beat:number,bank=0,pitch=0)=>{
      animal.pose({x:0,y:0,z:0},0,pitch,1,{beat,bank,effort:1.52,breath:.723*beat})
      animal.obj.updateMatrixWorld(true)
    }
    const margin=.39+radius('turtle',1.301)
    for(let n=0;n<19;n++){
      const beat=2*Math.PI*n/19
      set(beat,n%2?.14:-.14,n%3?.381:-.381)
      for(const part of m) for(let i=0;i<part.geometry.attributes.position.count;i++) {
        const r=part.getVertexPosition(i,p).applyMatrix4(part.matrixWorld).length()
        assert(r<extent)
        assert(r*1.301+.052<margin)
      }
      set(beat)
      tip.push(flipper.getVertexPosition(k,p).y)
    }
    assert(Math.max(...tip)-Math.min(...tip)>.248)
    set(0)
    assert(Math.abs(flipper.getVertexPosition(k,p).y-tip[0])<1e-6)
    animal.dispose()
    assert.equal(memory,0)
  })

  test('the streaming turtle marks its pose channel and stays inside the envelope at tier '+tier,()=>{
    const small=turtle(tier)
    assert(validate(small))
    const a=small.vertices
    let tip=0
    for(let i=0;i<a.length;i+=STRIDE){
      assert(Math.hypot(a[i],a[i+1],a[i+2])<extent)
      assert.equal(a[i+13],9)
      tip=Math.max(tip,a[i+12])
    }
    assert(tip>.96)
  })
}
