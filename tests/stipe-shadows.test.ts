import test from 'node:test'
import assert from 'node:assert/strict'
import { registerHooks } from 'node:module'
import { pathToFileURL } from 'node:url'
import { vec } from '../src/core/math.ts'
import { displacement, frondProfile, shootRadius } from '../src/geometry/wake.ts'
import { aliases } from '../tools/libraries.mjs'
import { load, T } from '../tools/skins.mjs'

const hooks=registerHooks({
  resolve(key,context,next) {
    if(Object.hasOwn(aliases,key)) return {url:pathToFileURL(aliases[key]).href,shortCircuit:true}
    return next(key,context)
  },
})
const { Colonies }=await import('../src/render/colonies.mjs')
const { localSignature,stipeLimit,sunCasters }=await import('../src/render/occlusion.mjs')
hooks.deregister()

test('shadow trim respects bent blades on either side of a moving light plane',async()=>{
  const scene=new T.Scene()
  for(const id of [70,71,72,80,81,82,90,91,92,300,301,302]){
    const group=new Colonies(await load(id),()=>{},{})
    for(const h of [.4,3,12,32]){
      scene.clear()
      group.begin()
      const edge=shootRadius*h+displacement
      for(const x of [9,edge-.001,edge+.001,16*edge])
        group.plant(vec(x,3,9),1.219,h,[1,1,1])
      group.submit(scene)
      const plane=new T.Plane(new T.Vector3(-1,0,0))
      for(const o of scene.children) {
        assert(o.userData.stipe)
        assert.equal(stipeLimit(o,{planes:[plane]}),2)
        assert.equal(o.userData.casters,4)
        assert.equal(o.count,4)
      }
    }
    group.dispose()
  }
})

test('a rotating crown keeps the same swept volume on the lamp and the colour pass',async()=>{
  const scene=new T.Scene()
  const blocker=new T.Plane(new T.Vector3(-1,0,0))
  for(const id of [70,71,72,80,81,82,90,91,92,300,301,302]) {
    const batch=new Colonies(await load(id),()=>{},{},true,false,id)
    const profile=frondProfile[id-id%10 as keyof typeof frondProfile]
    // The normalised coordinates are expressed in the shoot frame.
    for(const part of batch.parts) assert(part.matrix.equals(new T.Matrix4()))
    const h=12
    for(const yaw of [0,1.842,-.516,Math.PI]) {
      const x=profile.map(([x,y,z,r])=>r-x*Math.cos(yaw)-z*Math.sin(yaw))
      const edge=displacement+h*Math.max(...x)
      assert(edge<displacement+h*shootRadius)
      scene.clear()
      batch.begin()
      for(const shift of [-.002,.002]) batch.plant(vec(edge+shift,0,0),yaw,h,[1,1,1])
      batch.submit(scene)
      for(const obj of scene.children) {
        assert.equal(stipeLimit(obj,{planes:[blocker]}),1)
        assert.equal(stipeLimit(obj,{planes:[]},vec(40,4,0),6),0)
        assert.equal(stipeLimit(obj,{planes:[]},vec(40,4,0),48),2)
        assert.equal(obj.count,2)
      }
    }
    batch.dispose()
  }
})

test('the hand light and the directional map keep independent prefixes and leave colour intact',async()=>{
  const scene=new T.Scene(),eye=new T.Vector3()
  const batch=new Colonies(await load(302),()=>{},{})
  const lamp=new T.SpotLight(0xffffff,1,44,.619)
  lamp.target.position.set(0,0,-3)
  lamp.position.set(0,0,0)
  lamp.shadow.camera.userData.inspection=true
  lamp.updateMatrixWorld()
  lamp.target.updateMatrixWorld()
  lamp.shadow.updateMatrices(lamp)
  const sun=new T.DirectionalLight()
  sun.position.set(0,10,-10)
  sun.target.position.set(0,0,-10)
  function submit(z:number[]) {
    scene.clear()
    batch.begin()
    for(const d of z) batch.plant(vec(0,-1,d),0,2,[1,1,1])
    batch.submit(scene)
    const stationary=localSignature(scene,lamp,eye)
    sunCasters(scene,sun,true)
    for(const o of scene.children) assert.equal(o.count,z.length)
    return stationary
  }
  assert.equal(submit([-4,-10,-36]),null)
  for(const obj of scene.children){
    assert.equal(obj.userData.inspection,2)
    assert.equal(obj.userData.casters,2)
  }
  assert(submit([-22,-30,-65]))
  assert(scene.children.every(o=>!o.castShadow))
  assert.equal(submit([-1,-32]),null)
  for(const obj of scene.children) {
    assert(obj.castShadow)
    assert.equal(obj.userData.casters,0)
    assert.equal(obj.userData.inspection,1)
    obj.onBeforeShadow(null,null,null,lamp.shadow.camera,null,{})
    assert.equal(obj.count,1)
    obj.onAfterShadow()
    assert.equal(obj.count,2)
  }
  batch.dispose()
  lamp.shadow.dispose()
  sun.shadow.dispose()
})
