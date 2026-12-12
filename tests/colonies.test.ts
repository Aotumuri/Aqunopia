import { test } from 'node:test'
import { registerHooks } from 'node:module'
import { pathToFileURL } from 'node:url'
import assert from 'node:assert/strict'
import { aliases } from '../tools/libraries.mjs'

const hooks=registerHooks({
  resolve(specifier,context,next){
    if(specifier==='three') return {url:pathToFileURL(aliases.three).href,shortCircuit:true}
    return next(specifier,context)
  },
})
const T=await import('three')
const { Colonies }=await import('../src/render/colonies.mjs')
hooks.deregister()

test('a reused glTF group keeps its local transform and plain vector offsets across growth',()=>{
  const source=new T.Group(),scene=new T.Scene(),obj=new T.Mesh()
  obj.position.set(1,0,0)
  obj.scale.setScalar(.5)
  source.add(obj)
  let bytes=0
  const batch=new Colonies(source,(n:number)=>{bytes+=n})
  for(let i=0;i<11;i++) batch.plant({x:10+i,y:2,z:7},Math.PI/2,2,[1,.25,.5])
  assert.equal(batch.submit(scene),11)
  assert.equal(scene.children.length,1)
  const mesh=scene.children[0]
  for(let i=0;i<11;i++) {
    const m=new T.Matrix4(),color=new T.Color()
    mesh.getMatrixAt(i,m)
    mesh.getColorAt(i,color)
    assert(m.elements.every(Number.isFinite))
    assert.deepEqual(new T.Vector3().setFromMatrixPosition(m).toArray(),[10+i,2,5])
    assert.deepEqual(color.toArray(),[1,.25,.5])
  }
  assert.equal(bytes,16*76)
  batch.dispose()
  assert.equal(scene.children.length,0)
  assert.equal(bytes,0)
})
