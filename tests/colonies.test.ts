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
const { Rig }=await import('../src/render/physical.mjs')
const { localSignature }=await import('../src/render/occlusion.mjs')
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

test('shadow silhouettes share a stream but are never drawn in the primary view',()=>{
  const source=new T.Group(),scene=new T.Scene()
  source.add(new T.Mesh())
  const batch=new Colonies(source,()=>{})
  batch.plant({x:0,y:0,z:0},0,1,[1,1,1])
  for(let i=1;i<6;i++) batch.shadowCopies.push({offset:{x:i,y:0,z:0},yaw:0,size:1})
  assert.equal(batch.submit(scene),1)
  const mesh=scene.children[0]
  assert.equal(mesh.count,1)
  const color=new T.Texture()
  const depth=new T.MeshDepthMaterial({map:color,alphaMap:color})
  const shadow=()=>mesh.onBeforeShadow(null,mesh,null,null,mesh.geometry,depth)
  shadow()
  assert.equal(depth.map,null)
  assert.equal(depth.alphaMap,null)
  depth.alphaTest=.5
  depth.map=color
  shadow()
  assert.equal(depth.map,color)
  assert.equal(mesh.count,6)
  mesh.onAfterShadow()
  assert.equal(mesh.count,1)
  assert.equal(mesh.userData.casters,6)
  batch.begin()
  scene.clear()
  assert.equal(batch.submit(scene),0)
  assert.equal(scene.children.length,0)
  batch.dispose()
})

test('the local lamp on imported surfaces follows the same eye ray as the water',()=>{
  const rig=new Rig(),scene=new T.Scene()
  const u={uSea:{value:{x:104,y:.41,z:.18}},uFrame:{value:{y:1}},uSun:{value:new T.Vector3(0,1,0)}}
  for(const dir of [[0,0,-1],[1,0,0],[0,.99,-.111],[0,-.96,.294]]) {
    const forward=new T.Vector3(...dir).normalize()
    rig.light({},scene,{...u,uForward:{value:forward}},[])
    const {lamp}=rig
    assert.equal(lamp.position.length(),0)
    assert(lamp.intensity>0)
    assert(lamp.target.position.clone().sub(lamp.position).normalize().distanceTo(forward)<1e-7)
  }
  u.uFrame.value.y=0
  rig.light({},scene,{...u,uForward:{value:new T.Vector3(0,1,0)}},[])
  assert.equal(rig.lamp.intensity,0)
  rig.dispose()
})

test('a local depth pass survives floating-origin changes and tracks motion in its cone',()=>{
  const source=new T.Group(),scene=new T.Scene()
  source.add(new T.Mesh(new T.BoxGeometry(1,1,1)))
  const instances=new Colonies(source,()=>{})
  const spot=new T.SpotLight(0xffffff,1,12,1.18)
  function observe(eye:number,offset:number,extra?:any) {
    scene.clear()
    instances.begin()
    instances.plant({x:5-eye,y:1.81,z:offset},.15,1,[1,1,1])
    instances.plant({x:24-eye,y:0,z:0},.15,1,[1,1,1])
    instances.submit(scene)
    if(extra) scene.add(extra)
    spot.position.set(5-eye,5,1)
    spot.target.position.set(5-eye,1,0)
    spot.updateMatrixWorld()
    spot.target.updateMatrixWorld()
    spot.shadow.updateMatrices(spot)
    spot.castShadow=true
    scene.add(spot)
    return localSignature(scene,spot,new T.Vector3(eye,0,0))
  }
  const a=observe(5.01,.4)
  assert(a)
  assert.equal(a,observe(7.933,.4))
  assert.notEqual(a,observe(7.933,.428))
  assert.notEqual(a,observe(7.933,41))
  assert(!scene.children[0].castShadow)
  const group=new T.Group()
  group.add(new T.Mesh(new T.BoxGeometry(1,1,1)))
  group.position.set(0,1,0)
  assert.equal(observe(5,.4,group),null)
  assert(scene.children[0].castShadow)
  instances.dispose()
  spot.shadow.dispose()
})
