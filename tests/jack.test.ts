import { test } from 'node:test'
import assert from 'node:assert/strict'
import { load, meshes, swimmer, T } from '../tools/skins.mjs'
import { turningRadius } from '../src/life/habitats.ts'
import { strokeAt } from '../src/life/jack.ts'
import { jack } from '../src/geometry/jack.ts'
import { Mat, STRIDE, validate } from '../src/geometry/mesh.ts'

for(const lod of [0,1,2]) test('school vertices carry the axial response at tier '+lod,()=>{
  const mesh=jack(lod)
  assert(validate(mesh))
  const v=mesh.vertices
  let tail=0
  for(let i=0;i<v.length;i+=STRIDE) {
    for(const [j,c] of strokeAt(v[i]).entries()) assert(Math.abs(c-v[i+10+j])<1e-6)
    assert.equal(v[i+13],11)
    if(v[i]<-.47 && v[i+9]===Mat.fin) tail++
  }
  assert(tail>=2)
})

for(const id of [4000,4001,4002]) test('throat opens below fixed cheek and fork tracks the school '+id,async()=>{
  const actor=swimmer(await load(id),id,()=>{})
  const parts=meshes(actor.obj),v=new T.Vector3()
  const cap=turningRadius('jack',1)
  let tip=0,lower=0,upper=0,amplitude=0,dip=0
  for(let j=0;j<16;j++) {
    const beat=j*Math.PI/8
    const bank=j%2?.366*Math.cos(beat*2):0
    actor.pose(new T.Vector3(),0,0,1,{beat,bank,effort:.85,breath:beat})
    actor.obj.updateMatrixWorld(true)
    for(const part of parts) {
      const p=part.geometry.attributes.position
      for(let i=0;i<p.count;i++){
        part.getVertexPosition(i,v)
        assert(v.lengthSq()<cap*cap)
        const x=p.getX(i),y=p.getY(i),z=p.getZ(i)
        if(part===parts[0] && x>.326 && y>.029) {
          upper++
          assert(Math.hypot(v.x-x,v.y-y,v.z-z)<1e-5)
        }
        if(part===parts[0] && x>.467 && y<-.004) {
          lower++
          dip=Math.max(dip,y-v.y)
        }
        if(part===parts[3] && x<-.47) {
          tip++
          const [s,c,b]=strokeAt(x)
          const shift=s*Math.sin(beat)+c*Math.cos(beat)+b*bank
          // Subpixel at the 58 px crossover at cruising effort.
          assert(Math.abs(v.z-z-shift)*58<1)
          if(!bank) amplitude=Math.max(amplitude,Math.abs(v.z-z))
        }
      }
    }
  }
  actor.dispose()
  assert(upper && lower && tip)
  assert(dip>.006 && dip<.01)
  assert(amplitude>.071 && amplitude<.107)
})
