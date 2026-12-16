import { test } from 'node:test'
import { registerHooks } from 'node:module'
import { pathToFileURL } from 'node:url'
import assert from 'node:assert/strict'
import { Mesh,translate } from '../src/geometry/mesh.ts'
import { aliases } from '../tools/libraries.mjs'

const hooks=registerHooks({
  resolve(specifier,context,next){
    if(specifier==='three') return {url:pathToFileURL(aliases.three).href,shortCircuit:true}
    return next(specifier,context)
  },
})
const T=await import('three')
const { buffer }=await import('../src/render/buffers.mjs')
const { Mirror }=await import('../src/render/mirror.mjs')
const { ReflectedFronds }=await import('../src/render/reflection.mjs')
const { Colonies }=await import('../src/render/colonies.mjs')
const { advance, nocturne, ocean }=await import('../src/render/ocean.mjs')
const { Rig,immerse }=await import('../src/render/physical.mjs')
const { Shadows }=await import('../src/render/shadows.mjs')
const { localSignature,overlaps }=await import('../src/render/occlusion.mjs')
const { SkinPrograms }=await import('../src/render/programs.mjs')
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

test('the surface borrows coarse stems and restores the main view even after a failed draw',()=>{
  const source=new T.Group(),scene=new T.Scene()
  source.add(new T.Mesh())
  const group=new Colonies(source,()=>{})
  const pass=new ReflectedFronds({})
  const library={records:new Map([[72,{group}]])}
  group.plant({x:0,y:0,z:0},0,1,[1,1,1])
  group.shadowCopies.push({offset:{x:1,y:0,z:0},yaw:0,size:1})
  group.submit(scene)
  const mesh=scene.children[0],original=mesh.material
  const draw=()=>{
    assert.notEqual(mesh.material,original)
    assert.equal(mesh.layers.isEnabled(2),true)
    assert.equal(mesh.count,2)
  }
  pass.render(scene,library,draw)
  const restored=()=>{
    assert.equal(mesh.material,original)
    assert.equal(mesh.layers.mask,1)
    assert.equal(mesh.count,1)
    assert.equal(mesh.parent,scene)
  }
  restored()
  assert.throws(()=>pass.render(scene,library,()=>{ draw();throw Error('loss') }),/loss/)
  restored()
  group.begin()
  pass.render(scene,library,restored)
  pass.dispose()
  group.dispose()
})

test('a fixed cone tracks its own source and releases the shadow camera on exit',()=>{
  const rig=new Rig(),scene=new T.Scene(),u=ocean()
  const axis=new T.Vector3(),forward=new T.Vector3(0,0,-1)
  const view={right:axis,up:axis,forward,sx:1,sy:1,reach:41}
  const spot={p:new T.Vector3(0,-53,-3),aim:new T.Vector3(0,-57,-5),reach:12,color:[1,.81,.37]}
  const frame={eye:new T.Vector3(0,-55,0),time:46,water:{silt:.21,cold:0,forest:0,heat:0}}
  const wide=rig.key.angle
  function draw(lights:unknown[],detail=true) {
    advance(u,view,{...frame,lights,quality:{detail,rays:false},lamp:false})
    rig.light({getRenderTarget:()=>true,shadowMap:{}},scene,u,[],detail)
    return rig.key.angle
  }
  const narrow={...spot,halfAngle:.69}
  assert.equal(draw([narrow]),.69)
  assert.equal(u.uConeEnd.value,1)
  assert.equal(rig.key.target.position.y,-2)
  assert.equal(draw([]),wide)
  assert.equal(u.uConeEnd.value,0)
  assert.equal(draw([narrow]),.69)
  assert.equal(draw([spot]),wide)
  assert.equal(u.uPeaks.value[0],0)
  assert.equal(draw([narrow],false),wide)
  assert.equal(rig.key.castShadow,false)
  assert.equal(u.uLocalWeight.value,0)
  assert.equal(u.uConeEnd.value,1)
  assert(u.uPeaks.value[0]>0)
  draw([spot],false)
  assert.equal(u.uLocalWeight.value,1)
  assert.equal(u.uConeEnd.value,0)
  rig.dispose()
  u.uAtlas.value.dispose()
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
  assert.equal(scene.children[0].userData.casters,1)
  // A moving object at the head of the list prevents reuse. Independent
  // batches should still be cropped against the shadow camera.
  assert.equal(observe(5,.4,group),null)
  const obj=scene.children[0]
  obj.userData.casters=2
  scene.children.reverse()
  assert.equal(localSignature(scene,spot,new T.Vector3(5,0,0)),null)
  assert.equal(obj.userData.casters,1)
  instances.dispose()
  spot.shadow.dispose()
})

test('a rigid batch clips each primitive independently without losing a hidden caster or its tint',()=>{
  const root=new T.Group(),scene=new T.Scene(),camera=new T.PerspectiveCamera(60,1,.1,30)
  const a=new T.Mesh(new T.BoxGeometry()),b=new T.Mesh(new T.BoxGeometry())
  b.position.x=8
  root.add(a,b)
  const batch=new Colonies(root,()=>{})
  const f=new T.Frustum().setFromProjectionMatrix(camera.projectionMatrix)
  for(const x of [-8,1,7,-1]) batch.plant({x,y:0,z:-4},0,1,[x+10,.2,.1])
  batch.shadowCopies.push({offset:{x:9,y:1,z:0},yaw:0,size:1})
  batch.submit(scene,f)
  const [first,second]=scene.children
  assert.equal(first.count,2)
  assert.equal(second.count,1)
  const depth=new T.MeshDepthMaterial()
  function entries(object){
    return Array.from({length:object.count},(_,i)=>{
      const m=new T.Matrix4(),c=new T.Color()
      object.getMatrixAt(i,m)
      object.getColorAt(i,c)
      return [m.elements[12],c.r]
    })
  }
  const two=[[1,11],[-1,9]]
  assert.deepEqual(entries(first),two)
  assert.deepEqual(entries(second),[[0,2]])
  for(const mesh of [first,second]) {
    mesh.onBeforeShadow(null,mesh,null,null,mesh.geometry,depth)
    assert.equal(mesh.count,5)
    assert.equal(mesh.userData.casters,5)
    if(mesh===first) assert.deepEqual(entries(mesh).sort((a,b)=>a[0]-b[0]),
      [[-8,2],[-1,9],[1,11],[7,17],[9,1]])
    mesh.onAfterShadow()
  }
  assert.deepEqual(entries(first),two)
  assert.deepEqual(entries(second),[[0,2]])
  batch.dispose()
})

test('a moving local beam culls remote repeats while every sampled angle stays in the signature',()=>{
  const scene=new T.Scene(),source=new T.Group()
  source.add(new T.Mesh(new T.BoxGeometry(.3,.3,.3)))
  const batch=new Colonies(source,()=>{})
  const lamp=new T.SpotLight(0xffffff,1,9,1.17),eye=new T.Vector3()
  lamp.position.set(0,0,0)
  lamp.target.position.set(0,0,-1)
  lamp.updateMatrixWorld()
  lamp.target.updateMatrixWorld()
  lamp.shadow.updateMatrices(lamp)
  const sample=(time:string,yaw:number)=>{
    scene.clear()
    batch.begin()
    for(const [x,z] of [[0,-6],[8,-8],[0,2],[99,-6]]) batch.plant({x,y:0,z},yaw,1,[1,1,1])
    batch.submit(scene)
    const group=new T.Group()
    group.add(new T.Mesh(new T.BoxGeometry(.5,.5,.5)))
    group.position.set(0,0,-2)
    scene.add(group)
    const shape=localSignature(scene,lamp,eye,time)
    const mesh=scene.children[0]
    assert.equal(mesh.count,4)
    assert.equal(mesh.userData.casters,1)
    assert(mesh.castShadow)
    return shape
  }
  const a=sample('1',0)
  assert(a)
  assert.equal(a,sample('1',0))
  assert.notEqual(a,sample('1',.01))
  assert.notEqual(a,sample('2',0))
  batch.dispose()
  lamp.shadow.dispose()
})

test('material preparation uses the same instancing variant without retaining a visible batch',()=>{
  const root=new T.Group(),mesh=new T.Mesh()
  root.add(mesh)
  let bytes=0
  const batch=new Colonies(root,(n:number)=>{bytes+=n})
  const preview=batch.sample()
  assert.equal(bytes,0)
  assert.equal(batch.submit(new T.Scene()),0)
  assert(preview.children[0].instanceColor)
  assert.equal(preview.children[0].material,mesh.material)
  assert.equal(preview.children[0].geometry,mesh.geometry)
  preview.children[0].dispose()
  batch.plant({x:0,y:0,z:0},0,1,[1,1,1])
  assert.equal(batch.submit(new T.Scene()),1)
  assert.equal(bytes,4*76)
  batch.dispose()
  assert.equal(bytes,0)
})

test('the night source stays inside the refracted window through both twilights',()=>{
  let prior=nocturne(0).w
  for(let i=0;i<=2048;i++) {
    const phase=i*Math.PI/1024
    const {above,below,w}=nocturne(phase)
    for(const d of [above,below]) assert(Math.abs(Math.hypot(d.x,d.y,d.z)-1)<1e-9)
    assert(Math.abs(below.x*1.333-above.x)<1e-9)
    assert(Math.abs(below.z*1.333-above.z)<1e-9)
    assert(below.y>.66 && below.y<=1)
    assert(w>=0 && w<=1 && Math.abs(w-prior)<.012)
    prior=w
  }
  assert.equal(nocturne(Math.PI/2).w,0)
  assert.equal(nocturne(3*Math.PI/2).w,1)
})

test('only rigid instances in the shadow stream can keep a stationary light map',()=>{
  const lamp=new T.SpotLight(0xffffff,1,9,.78)
  const scene=new T.Scene()
  const eye=new T.Vector3()
  const make=(tail:number)=>{
    const vertices=new Float32Array(42)
    vertices[9]=vertices[23]=4
    vertices[37]=tail
    return buffer({vertices,indices:new Uint32Array([0,1,2])},true,new T.MeshBasicMaterial(),()=>{})
  }
  const stream=new Float32Array([0,0,-4,.8,.1,.12,1,.71, 1,2,-2,.9,.2,.19,3,.69])
  const batch=make(4)
  function render(offset=0,n=1,item=batch,data=stream) {
    eye.set(offset,0,0)
    lamp.position.set(-offset,0,0)
    lamp.target.position.set(-offset,0,-3)
    lamp.updateMatrixWorld()
    lamp.target.updateMatrixWorld()
    lamp.shadow.updateMatrices(lamp)
    item.update(data,2,n)
    scene.clear().add(item.object)
    return localSignature(scene,lamp,eye)
  }
  const first=render()
  assert(first)
  stream[0]=-5.542
  stream[6]=4.72
  stream[7]=.33
  stream[10]=-8
  assert.equal(render(5.542),first)
  assert.notEqual(render(5.542,2),first)
  const larger=new Float32Array(32)
  larger.set(stream)
  for(const i of [1,2,3,4,5]){
    const prior=larger[i]
    larger[i]+=.01
    assert.notEqual(render(5.542,1,batch,larger),first)
    larger[i]=prior
  }
  assert.equal(render(5.542,1,batch,larger),first)
  for(const tail of [0,22]) {
    const chipped=make(tail)
    const value=render(5.542,1,chipped)
    assert(value)
    stream[7]+=.24
    assert.equal(render(5.542,1,chipped),value)
    stream[6]-=.12
    assert.notEqual(render(5.542,1,chipped),value)
    chipped.dispose()
  }
  for(const tail of [3,5,6,7,8,9,17,18,30]){
    const mixed=make(tail)
    assert.equal(render(5.542,1,mixed),null)
    mixed.dispose()
  }
  batch.dispose()
  lamp.shadow.dispose()
})

test('dormant directional shadows preserve the light layout without updating or sampling depth',()=>{
  const scene=new T.Scene(),rig=new Rig(),r={shadowMap:{needsUpdate:false}}
  const u={uSea:{value:new T.Vector4()},uSun:{value:new T.Vector3(0,1,0)},
    uForward:{value:new T.Vector3(0,0,-1)},uEye:{value:new T.Vector3()},uFrame:{value:new T.Vector4()}}
  const shade=new Shadows(r,()=>new T.MeshDepthMaterial(),u)
  const surface=new T.MeshStandardMaterial(),mesh=new T.Mesh()
  immerse(surface,u)
  function observe(depth:number,light:number,expected:number,detail=true) {
    scene.clear()
    r.shadowMap.needsUpdate=shade.sun.shadow.needsUpdate=false
    rig.key.castShadow=expected===2
    scene.add(rig.sun,rig.key)
    u.uSea.value.set(depth,light,0,0)
    shade.attach(r,scene,u,rig,detail)
    surface.onBeforeRender(null,scene,null,null,mesh)
    const lights=scene.children.filter(o=>o.isDirectionalLight)
    assert.equal(lights.length,1)
    assert.equal(lights[0].castShadow,detail && expected!==2)
    assert.equal(shade.values.uShade.value,expected)
    assert.equal(mesh.receiveShadow,expected!==0)
    assert.equal(r.shadowMap.needsUpdate,expected===1)
    if(!expected && detail) {
      assert.equal(shade.sun.shadow.intensity,0)
      assert.deepEqual(shade.sun.position,rig.sun.position)
      assert.equal(shade.source,null)
    }
  }
  observe(3,.181,1)
  observe(3,.179,0)
  observe(3,.18,1)
  observe(88,.61,0)
  observe(88,.61,2)
  observe(3,.61,0,false)
  shade.dispose()
  rig.dispose()
  surface.dispose()
})

test('local pitch matches the mesh and normals on both the visible and caster transforms',()=>{
  const root=new T.Group(),scene=new T.Scene()
  root.add(new T.Mesh())
  const batch=new Colonies(root,()=>{})
  const offset={x:14,y:-3,z:1},p={x:1,y:4,z:3},normal={x:0,y:0,z:1}
  for(const pitch of [-2.11,-.24,0,.8,1.41]){
    const yaw=.862,size=1.41
    batch.begin()
    batch.plant(offset,yaw,size,[1,1,1],pitch)
    batch.shadowCopies.push({offset,yaw,size,pitch})
    assert.equal(batch.submit(scene),1)
    const mesh=new Mesh()
    mesh.vertex(p,normal,[1,1,1],1)
    translate(mesh,0,offset,yaw,size,pitch)
    const point=new T.Vector3().fromArray(mesh.vertices)
    const n=new T.Vector3().fromArray(mesh.vertices,3)
    for(const i of [0,1]){
      const m=new T.Matrix4()
      scene.children[0].getMatrixAt(i,m)
      assert(point.distanceTo(new T.Vector3().copy(p).applyMatrix4(m))<1e-5)
      assert(n.distanceTo(new T.Vector3().copy(normal).transformDirection(m))<1e-5)
    }
    scene.clear()
  }
  batch.dispose()
})

test('a rotated rigid submission matches corner support with a world-space margin',()=>{
  const camera=new T.PerspectiveCamera(61,1.6,.052,79)
  const f=new T.Frustum().setFromProjectionMatrix(camera.projectionMatrix)
  const g=new T.BoxGeometry(14,.67,.139)
  g.translate(-2,.78,.008)
  g.computeBoundingBox()
  let skipped=0,seen=0
  const {min,max}=g.boundingBox
  for(let i=0;i<2304;i++) {
    const m=new T.Matrix4().makeRotationFromEuler(new T.Euler(i*.42,i*.334,i*.09))
    m.scale(new T.Vector3(i%3?1:-1,1.69,3.08))
    m.setPosition(Math.sin(i*17)*15,Math.cos(i*7)*10,Math.sin(i*.014)*10-7)
    const corners=[]
    for(const x of [min.x,max.x]) for(const y of [min.y,max.y]) for(const z of [min.z,max.z])
      corners.push(new T.Vector3(x,y,z).applyMatrix4(m))
    const expected=f.planes.every(p=>{
      const pad=.002*p.normal.manhattanLength()
      return corners.some(q=>p.distanceToPoint(q)>=-pad)
    })
    assert.equal(overlaps(f,g.boundingBox,m),expected)
    const coarse=f.intersectsBox(g.boundingBox.clone().applyMatrix4(m).expandByScalar(.002))
    if(expected) {assert(coarse);seen++}
    else if(coarse) skipped++
  }
  assert(seen>100 && skipped>100)
  const point=new T.Box3(new T.Vector3(),new T.Vector3())
  const test=(z:number)=>overlaps(f,point,new T.Matrix4().makeTranslation(0,0,z))
  assert(test(-.0501))
  assert(!test(-.0499))
  g.dispose()
})

test('a frozen reflection sees a replacement and a changed batch even with equal scene size',()=>{
  const u=ocean(),scene=new T.Scene(),camera=new T.PerspectiveCamera(65,1,.052,108)
  u.uForward.value.set(0,0,-1)
  u.uUp.value.set(0,1,0)
  u.uSea.value.set(1,1,0,0)
  const surface=new Mirror(()=>new T.ShaderMaterial(),u)
  let draws=0
  const renderer={
    getClearAlpha:()=>1,getClearColor(){},setClearColor(){},
    setRenderTarget(){},clear(){},render(){draws++},
  }
  const sample=(t:number)=>{
    u.uFrame.value.x=t
    surface.draw(renderer,scene,camera,u,{records:new Map()})
    return draws
  }
  const geometry=new T.InstancedBufferGeometry()
  geometry.instanceCount=2
  const a=new T.Mesh(geometry),b=new T.Mesh(geometry)
  a.layers.enable(2)
  b.layers.enable(2)
  scene.add(a)
  assert.equal(sample(19),1)
  assert.equal(sample(19),1)
  scene.remove(a)
  scene.add(b)
  assert.equal(sample(19),2)
  geometry.instanceCount=1
  assert.equal(sample(19),3)
  assert.equal(sample(19),3)
  assert.equal(sample(19.05),3)
  assert.equal(sample(19.12),4)
  surface.dispose()
  geometry.dispose()
  a.material.dispose()
  b.material.dispose()
  u.uAtlas.value.dispose()
})

test('retired skin owners release local textures and never pin a per-animal fade',()=>{
  const cache=new SkinPrograms()
  const u=ocean()
  const atlas=u.uAtlas.value,tex=new T.Texture(),other=new T.Texture()
  const maps=new Set([tex,other])
  function skin(){
    const m=new T.MeshStandardMaterial({map:tex,normalMap:other})
    m.name='m01'
    immerse(m,u,false,true)
    return m
  }
  const shader=()=>({uniforms:{map:{value:tex},normalMap:{value:other}},
    vertexShader:'void main() {}',fragmentShader:'void main() {}'})
  const a=skin(),b=skin(),c=skin(),copy=skin()
  let disposed=0
  a.addEventListener('dispose',()=>disposed++)
  const local=shader()
  // The fade material invokes the original hook as a method of the copy.
  copy.onBeforeCompile=c.onBeforeCompile
  copy.onBeforeCompile(shader())
  assert(!cache.hold(copy,maps))
  assert(!cache.hold(c,maps))
  a.onBeforeCompile(local)
  b.onBeforeCompile(shader())
  assert(cache.hold(a,maps))
  assert.equal(disposed,0)
  assert(!cache.hold(b,maps))
  assert.equal(cache.owners.size,1)
  assert.equal(a.map,null)
  assert.equal(a.normalMap,null)
  assert.equal(local.uniforms.map.value,null)
  assert.equal(local.uniforms.normalMap.value,null)
  assert.equal(u.uAtlas.value,atlas)
  assert.equal(b.map,tex)
  cache.clear()
  cache.clear()
  assert.equal(cache.owners.size,0)
  assert.equal(disposed,1)
  for(const item of [tex,other,b,c,copy,atlas]) item.dispose()
})

test('one retired shader per temporary relief variant without its generated images',()=>{
  const cache=new SkinPrograms(),u=ocean()
  const image=new T.Texture(),normal=new T.Texture()
  const maps=new Set([image,normal])
  const register=(mapped:boolean,temporary=true)=>{
    const m=new T.MeshStandardMaterial(mapped?{map:image,normalMap:normal}:{})
    m.name='m02'
    immerse(m,u,true,false,temporary)
    const shader={uniforms:{map:{value:m.map},normalMap:{value:m.normalMap}},
      vertexShader:'void main() {}',fragmentShader:'void main() {}'}
    m.onBeforeCompile(shader)
    const result=cache.hold(m,maps)
    if(result) {
      assert(!m.map && !m.normalMap)
      assert(!shader.uniforms.map.value && !shader.uniforms.normalMap.value)
    } else m.dispose()
    return result
  }
  assert(!register(true,false))
  assert(register(false) && register(true))
  assert(!register(false) && !register(true))
  assert.equal(cache.owners.size,2)
  cache.clear()
  image.dispose()
  normal.dispose()
  u.uAtlas.value.dispose()
})
