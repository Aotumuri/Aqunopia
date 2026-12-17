import { test } from 'node:test'
import { registerHooks } from 'node:module'
import { pathToFileURL } from 'node:url'
import assert from 'node:assert/strict'
import { aliases } from '../tools/libraries.mjs'
import { exponent, inCone } from '../src/render/penumbra.ts'
import { falloff } from '../src/render/lights.ts'

const hooks=registerHooks({
  resolve(specifier,context,next) {
    if(specifier==='three') return {url:pathToFileURL(aliases.three).href,shortCircuit:true}
    return next(specifier,context)
  },
})
const T=await import('three')
const { Colonies }=await import('../src/render/colonies.mjs')
const { advance, ocean }=await import('../src/render/ocean.mjs')
const { Rig,immerse }=await import('../src/render/physical.mjs')
const { Shadows }=await import('../src/render/shadows.mjs')
const { localSignature,shadowCone }=await import('../src/render/occlusion.mjs')
hooks.deregister()

function station() {
  const rig=new Rig(),u=ocean(),scene=new T.Scene()
  const r={getRenderTarget:()=>true,shadowMap:{needsUpdate:false}}
  const shade=new Shadows(r,()=>new T.MeshDepthMaterial(),u)
  const eye=new T.Vector3(1023.61,-135,4156.33)
  const frame={eye,time:45,water:{silt:.21,cold:0,forest:0,heat:0}}
  function draw(forward=new T.Vector3(0,0,-1),lamp=true,detail=true) {
    const right=new T.Vector3(-forward.z,0,forward.x).normalize()
    const up=new T.Vector3().crossVectors(right,forward)
    advance(u,{right,up,forward,sx:1,sy:1,reach:41},{...frame,quality:{detail,rays:false},lamp})
    r.shadowMap.needsUpdate=false
    rig.light(r,scene,u,[],detail)
    shade.attach(r,scene,u,rig,detail)
    shade.bind()
  }
  function dispose() {
    shade.dispose()
    rig.dispose()
    u.uAtlas.value.dispose()
  }
  return {scene,r,rig,shade,u,eye,draw,dispose}
}

test('the offset lamp stays inside clearance and meets the optical axis at focus',()=>{
  const {rig,u,draw,dispose}=station()
  const {lamp}=rig
  for(const dir of [[0,0,-1],[1,0,0],[0,.99,-.111],[0,-.96,.294],[-.4,.91,.315]]) {
    const forward=new T.Vector3(...dir).normalize()
    draw(forward)
    assert(lamp.position.length()<.25)
    assert(lamp.position.dot(u.uRight.value)<-.15)
    assert(lamp.position.dot(u.uUp.value)>.12)
    assert(lamp.intensity>0)
    assert(lamp.position.equals(u.uEmitter.value))
    const target=lamp.target.position
    assert(target.distanceTo(forward.clone().multiplyScalar(2.38))<1e-7)
    assert(target.clone().sub(lamp.position).normalize().distanceTo(u.uAxis.value)<1e-7)
    assert(Math.abs(u.uFlood.value.x-Math.cos(lamp.angle))<1e-7)
    assert(Math.abs(u.uFlood.value.y-Math.cos(lamp.angle*(1-lamp.penumbra)))<1e-7)
    const focus=target.clone().applyMatrix4(lamp.shadow.matrix)
    assert(Math.hypot(focus.x-.5,focus.y-.5)<1e-7)
    assert(focus.z>0 && focus.z<1)
  }
  draw(undefined,false)
  assert.equal(lamp.intensity,0)
  dispose()
})

test('a clear frame requests a map only for a lit, detailed view and reuses fixed depth',()=>{
  const {rig,scene,r,shade,draw,eye,dispose}=station()
  const {shadow}=rig.lamp,u=shade.values
  draw(undefined,false)
  assert.equal(shadow.needsUpdate,false)
  assert.equal(u.uFloodMap.value,null)
  draw()
  assert(r.shadowMap.needsUpdate)
  assert(shadow.needsUpdate)
  assert.equal(shade.storage(rig).inspection,0)
  const map=shadow.map=new T.WebGLRenderTarget(768,768)
  let freed=0
  map.addEventListener('dispose',()=>freed++)
  shade.bind()
  assert.deepEqual(shade.storage(rig),{sun:0,fixture:0,inspection:768*768*8})
  assert.equal(u.uFloodMap.value,map.texture)
  assert.equal(u.uShade.value,0)
  assert(u.uFloodProjection.value.equals(shadow.matrix))
  assert.deepEqual(u.uFloodStep.value.toArray(),[1/768,1/768])
  draw()
  assert(!shadow.needsUpdate)
  assert(!r.shadowMap.needsUpdate)
  draw(undefined,false)
  assert.equal(u.uFloodMap.value,null)
  assert.equal(u.uFloodStep.value.x,0)
  assert.equal(shade.storage(rig).inspection,768*768*8)
  eye.x+=.1
  draw()
  assert(shadow.needsUpdate)
  draw(new T.Vector3(1,0,0))
  assert(shadow.needsUpdate)
  draw(undefined,true,false)
  assert(!rig.lamp.castShadow)
  assert.equal(u.uFloodMap.value,null)
  assert(!shadow.needsUpdate)
  for(const light of [rig.key,shade.sun]) light.shadow.map=new T.WebGLRenderTarget(1024,1024)
  shade.releaseMaps(rig)
  assert.equal(freed,1)
  assert.deepEqual(shade.storage(rig),{sun:0,fixture:0,inspection:0})
  draw()
  assert(shadow.needsUpdate)
  const group=new T.Group()
  group.add(new T.Mesh(new T.BoxGeometry(.1,.1,.1)))
  group.position.set(0,0,-2)
  scene.add(group)
  draw()
  draw()
  assert(shadow.needsUpdate)
  dispose()
  assert.equal(freed,1)
})

test('the lamp and a fixed source can submit different prefixes of one live batch',()=>{
  const {rig,scene,draw,eye,dispose}=station()
  const root=new T.Group()
  root.add(new T.Mesh(new T.BoxGeometry(.4,.4,.4)))
  const group=new Colonies(root,()=>{})
  const fixture=new T.SpotLight(0xffffff,1,10,.51)
  fixture.position.set(4,0,0)
  fixture.target.position.set(4,0,-3)
  fixture.updateMatrixWorld()
  fixture.target.updateMatrixWorld()
  fixture.shadow.updateMatrices(fixture)
  const depth=new T.MeshDepthMaterial()
  const plant=(x:number,z:number)=>group.plant({x,y:0,z},0,1,[1,1,1])
  for(const both of [true,false]) {
    scene.clear()
    group.begin()
    if(both) plant(4,-2)
    plant(0,-2)
    plant(0,-17)
    const visible=group.submit(scene)
    const mesh=scene.children[0]
    draw()
    assert(localSignature(scene,fixture,eye,undefined,true))
    assert(mesh.castShadow)
    const before=(camera:unknown)=>mesh.onBeforeShadow(null,mesh,null,camera,mesh.geometry,depth)
    before(fixture.shadow.camera)
    assert.equal(mesh.count,+both)
    mesh.onAfterShadow()
    assert.equal(mesh.count,visible)
    before(rig.lamp.shadow.camera)
    assert.equal(mesh.count,1+Number(both))
    mesh.onAfterShadow()
    assert.equal(mesh.count,visible)
    group.submit(scene)
    localSignature(scene,fixture,eye)
    assert.equal(mesh.castShadow,both)
  }
  depth.dispose()
  fixture.shadow.dispose()
  group.dispose()
  dispose()
})

test('the broad phase retains overlapping spheres at both cone limits and drops remote parts',()=>{
  const origin=new T.Vector3(-.151,.129,.146)
  const forward=new T.Vector3(.91,.357,-.6).normalize()
  const axis=new T.Vector3().crossVectors(forward,new T.Vector3(0,1,0)).normalize()
  const angle=.907,cos=Math.cos(angle)
  const inside=(z:number,x:number,r:number)=>{
    const p=origin.clone().addScaledVector(forward,z).addScaledVector(axis,x)
    return inCone(p.x,p.y,p.z,r,origin,forward,cos)
  }
  assert(inside(-.1,0,.12))
  assert(!inside(-1,0,.04))
  assert(inside(14.25,6,.27))
  assert(!inside(14.28,6,.27))
  const reach=3*Math.tan(angle)+.15/cos
  assert(inside(3,reach-.0001,.15))
  assert(!inside(3,reach+.0001,.15))
})

test('the pinned spot shader keeps fixture falloff and a separate light mask',()=>{
  assert.notEqual(falloff,exponent)
  const u=ocean()
  for(const name of ['m61','m70']) {
    const surface=new T.MeshStandardMaterial()
    surface.name=name
    immerse(surface,u,name==='m61')
    const shader={...T.ShaderLib.standard,uniforms:{}}
    surface.onBeforeCompile(shader)
    const s=shader.fragmentShader
    assert(s.includes('poolShadow(spotShadowMap[ i ]'))
    if(name==='m61') assert(s.includes('receiveShadow && abs(spotLights[ i ].decay-'))
    else assert(s.includes('getShadow( spotShadowMap[ i ]'))
    surface.dispose()
  }
  u.uAtlas.value.dispose()
})

test('only the directional light carries surface focus before the shadow and BRDF',()=>{
  const u=ocean()
  const blades=['m06','m07','m61','m62','m65']
  for(const name of ['m02',...blades,'m70']) {
    const surface=new T.MeshStandardMaterial()
    surface.name=name
    immerse(surface,u,name!=='m70')
    const shader={...T.ShaderLib.standard,uniforms:{}}
    surface.onBeforeCompile(shader)
    const s=shader.fragmentShader
    const blade=blades.includes(name)
    const focus=blade?'sunlight*visibility*directSun(-vViewPosition)':'directLight.color *= directSun(geometryPosition);'
    assert.equal(s.split(focus).length,2)
    const position=s.indexOf(focus)
    if(blade) {
      assert(s.includes('sunlight*glaze+sunlit*glint'))
      assert(position<s.indexOf('vec3 fromLamp='))
    } else {
      const input=s.indexOf('getDirectionalLightInfo( directionalLight, directLight );')
      assert(input>=0 && input<position)
      assert(position<s.indexOf('directionalLightShadow = directionalLightShadows[ i ];'))
    }
    const path=s.slice(s.indexOf('vec3 underWater('),s.indexOf('void main() {'))
    assert(path.includes('daylightPath('))
    assert(!path.includes('caustic('))
    surface.dispose()
  }
  u.uAtlas.value.dispose()
})

test('local return survives actor removal, permutation and shadow changes',()=>{
  const {rig,scene,r,u,eye,dispose}=station()
  const forward=new T.Vector3(0,0,-1)
  const view={right:new T.Vector3(1,0,0),up:new T.Vector3(0,1,0),forward,sx:1,sy:1,reach:161}
  const pool={p:eye.clone().addScaledVector(forward,7),reach:12,color:[.3,.8,1]}
  const beam={...pool,aim:eye,halfAngle:.77}
  const near={obj:new T.Group(),id:3},far={obj:new T.Group(),id:4}
  near.obj.position.set(0,2,-4)
  far.obj.position.set(7,5,-70)
  function draw(lights:unknown[],actors:unknown[]=[],detail=true) {
    scene.clear()
    const water={silt:.21,cold:0,forest:0,heat:0}
    advance(u,view,{eye,time:45,water,lights,quality:{detail,rays:true},lamp:false})
    rig.light(r,scene,u,actors,detail)
    return [scene.environmentIntensity,rig.ambient.intensity,rig.key.intensity,rig.dayShadow]
  }
  const empty=draw([])
  const active=draw([pool])
  assert(active[0]>empty[0] && active[1]>empty[1])
  assert.equal(active[2],0)
  for(const actors of [[near],[near,far],[far,near],[far],[]]){
    for(const detail of [false,true]) assert.deepEqual(draw([pool],actors,detail),active)
  }
  const fixed=draw([beam],[near])
  assert(fixed[2]>0 && fixed[3]===0)
  assert.deepEqual(draw([beam]),fixed)
  assert.deepEqual(draw([pool]),active)
  assert.deepEqual(draw([],[near]),empty)
  dispose()
})

test('the sun, a fixed spot and a hand light retain separate rigid streams',()=>{
  const {rig,scene,shade,u,eye,r,dispose}=station()
  eye.y=-31
  const root=new T.Group()
  root.add(new T.Mesh(new T.BoxGeometry(.4,.4,.4)))
  const batch=new Colonies(root,()=>{})
  const forward=new T.Vector3(0,0,-1)
  const view={right:new T.Vector3(1,0,0),up:new T.Vector3(0,1,0),forward,sx:1,sy:1,reach:170}
  const light={p:eye.clone().add(new T.Vector3(8,0,0)),aim:eye.clone().add(new T.Vector3(8,0,-3)),
    halfAngle:.42,reach:11,color:[1,.6,.3]}
  const water={silt:.21,cold:0,forest:0,heat:0}
  for(const [time,day] of [[40,true],[1260,false],[50,true]] as const) {
    scene.clear()
    batch.begin()
    for(const [x,z] of [[0,-2],[0,-17],[8,-2],[32,-12]])
      batch.plant({x,y:0,z},0,1,[1,1,1])
    batch.submit(scene)
    const mesh=scene.children[0]
    advance(u,view,{eye,time,water,lights:[light],quality:{detail:true,rays:true},lamp:true})
    rig.light(r,scene,u,[],true)
    shade.attach(r,scene,u,rig,true)
    assert.equal(shade.source,rig.key)
    assert.equal(rig.key.shadow.camera.userData.simultaneous,day)
    assert.equal(scene.children.includes(shade.sun),day)
    if(day) assert(shade.sun.shadow.intensity>.99)
    for(const light of [shade.sun,rig.key])
      light.shadow.map??=new T.WebGLRenderTarget(1024,1024)
    shade.bind()
    shade.bindDaylight()
    assert.equal(shade.values.uOccluders.value,rig.key.shadow.map.texture)
    assert.equal(shade.daylight.uOccluders.value,day?shade.sun.shadow.map.texture:null)
    assert.equal(shade.daylight.uShadeWeight.value,day?1:0)
    assert.equal(shade.daylight.uProjection.value,shade.sun.shadow.matrix)
    const samples=[[rig.lamp,1],[rig.key,3]]
    if(day) samples.push([shade.sun,2])
    for(const [light,n] of samples) {
      mesh.onBeforeShadow(null,mesh,null,light.shadow.camera,mesh.geometry,{})
      assert.equal(mesh.count,n)
      mesh.onAfterShadow()
      assert.equal(mesh.count,4)
    }
  }
  shade.releaseMaps(rig)
  assert.equal(shade.daylight.uOccluders.value,null)
  assert.equal(shade.daylight.uShadeWeight.value,0)
  batch.dispose()
  dispose()
})

test('projected shadow planes retain receivers, upstream casters and filter margins',()=>{
  const {u,dispose}=station()
  u.uRight.value.set(1,0,0)
  u.uForward.value.set(0,0,-1)
  u.uUp.value.set(0,1,0)
  for(const wide of [.37,1,3.31]) for(const z of [-1,-.1,0,.621,.9,1]){
    u.uScale.value.set(wide,.71)
    for(const [x,y] of [[0,1],[0,0],[.8,.9]]) {
      u.uSun.value.set(x,y,z).normalize()
      if(!u.uSun.value.lengthSq()) continue
      const planes=shadowCone(u)
      if(z<0) assert(planes.length>=3)
      for(const k of [-1,-.5,0,.3,1]) for(const t of [-1,0,.76,1]) {
        const point=new T.Vector3(wide*k,.71*t,-1)
        for(const d of [.048,7,56]) for(const along of [0,2,51]) {
          const p=point.clone().multiplyScalar(d).addScaledVector(u.uSun.value,along)
          for(const plane of planes) assert(plane.distanceToPoint(p)>.45)
        }
      }
    }
  }
  dispose()
})

test('each band of direct sun dims with depth through the shelf',()=>{
  const {rig,eye,scene,draw,dispose}=station()
  let previous=[Infinity,Infinity,Infinity]
  for(let h=0;h<=124;h+=.5) {
    scene.clear()
    eye.y=-h
    draw(undefined,false)
    const c=rig.sun.color.toArray().map((v:number)=>v*rig.sun.intensity)
    assert(c.every((v:number,i:number)=>v>=0 && v<previous[i]))
    if(h===50) assert(c[0]<c[1] && c[1]<c[2])
    previous=c
  }
  dispose()
})

test('a missing or inactive solar texture cannot shadow the next water column',()=>{
  const {shade,eye,scene,draw,dispose}=station()
  const {uOccluders,uShadeWeight}=shade.daylight
  eye.y=-44
  draw(undefined,false)
  shade.bindDaylight()
  assert.equal(uOccluders.value,null)
  assert.equal(uShadeWeight.value,0)
  const map=shade.sun.shadow.map=new T.WebGLRenderTarget(1024,1024)
  for(const h of [44,92,78,20,107]){
    scene.clear()
    eye.y=-h
    draw(undefined,false)
    shade.bindDaylight()
    assert.equal(uOccluders.value,h<87?map.texture:null)
    assert.equal(uShadeWeight.value>0,h<87)
  }
  assert.equal(shade.sun.shadow.map,null)
  dispose()
})
