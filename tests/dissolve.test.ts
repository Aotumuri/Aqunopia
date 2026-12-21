import { test } from 'node:test'
import assert from 'node:assert/strict'
import { registerHooks } from 'node:module'
import { pathToFileURL } from 'node:url'
import { fanCurrent } from '../src/render/gorgonian.ts'
import { surfaceVS } from '../src/render/surface.ts'
import { vec } from '../src/core/math.ts'
import { colony } from '../src/world/colonies.ts'
import type { Renderer } from '../src/render/renderer.ts'
import { aliases } from '../tools/libraries.mjs'

const hooks=registerHooks({
  resolve(key,context,next) {
    if(Object.hasOwn(aliases,key)) return {url:pathToFileURL(aliases[key]).href,shortCircuit:true}
    return next(key,context)
  },
})
const T=await import('three')
const { Colonies }=await import('../src/render/colonies.mjs')
Reflect.set(globalThis,'MODEL_JSON','{"10":"a","11":"b","12":"c","70":"d","71":"e","72":"f","shore":["s1","s2"]}')
const { Library }=await import('../src/render/library.mjs')
Reflect.deleteProperty(globalThis,'MODEL_JSON')
hooks.deregister()

test('the paired stream survives resize, clipping and shadow-only copies',()=>{
  const source=new T.Mesh(new T.BoxGeometry(),new T.MeshStandardMaterial())
  let bytes=0
  const c=new Colonies(source,(n:number)=>bytes+=n,null,true)
  const scene=new T.Scene()
  const camera=new T.PerspectiveCamera(62,1,.1,50)
  const frustum=new T.Frustum().setFromProjectionMatrix(camera.projectionMatrix)
  for(let i=0;i<9;i++) c.plant({x:i%2?0:80,y:0,z:-6},0,1,[i,1,1],0,i/16)
  c.shadowCopies.push({offset:{x:1,y:0,z:-6},yaw:0,size:1})
  assert.equal(c.submit(scene,frustum),9)
  assert.equal(bytes,16*80)
  const [obj]=scene.children
  assert.equal(obj.count,4)
  assert.equal(obj.userData.casters,10)
  const cuts=obj.geometry.attributes.tierCut
  for(let i=0;i<obj.count;i++) assert.equal(cuts.getX(i),obj.instanceColor.getX(i)/16)
  assert.equal(cuts.getX(9),0)
  c.dispose()
  assert.equal(bytes,0)
})

test('the lens and arrival cuts follow a clipped skeleton without hiding a flexible fallback',()=>{
  const {library,resident}=fixture()
  const scene=new T.Scene()
  const camera=new T.PerspectiveCamera(64,1,.1,40)
  const eye=new T.Frustum().setFromProjectionMatrix(camera.projectionMatrix)
  library.populations=new Map()
  for(const [id,kind] of [[10,'layered'],[11,'flow'],[12,'local']] as const) {
    resident(id)
    const rec=library.records.get(id)
    rec.kind=kind
    rec.layered=kind==='layered'
    rec.sway=kind==='local'
    rec.assets.root=new T.Mesh(new T.BoxGeometry(),new T.MeshStandardMaterial())
    const group=library.group(rec,kind!=='layered')
    group.plant(vec(12,0,-3),0,1,[1,1,1],0,.25,.75)
    group.plant(vec(0,0,-3),0,1,[.25,1,1],0,-.5,-.375)
  }
  library.populate(scene,eye)
  for(const {group,id} of library.records.values()) {
    const [{obj}]=group.parts
    assert.equal(obj.count,id===10?1:2)
    assert.equal(obj.userData.casters,2)
    if(id===10) {
      assert.equal(obj.geometry.attributes.tierCut.getX(0),-.5)
      assert.equal(obj.geometry.attributes.tierCut.getY(0),-.375)
      assert.equal(obj.instanceColor.getX(0),.25)
    }
    group.dispose()
  }
})

function fixture() {
  const library=new Library({})
  library.frame=1
  library.load=()=>{}
  const resident=(id:number)=>{
    library.request(id,'budding')
    library.records.get(id).assets={root:new T.Mesh()}
  }
  const draw=(id:number,cut:number)=>library.budding(id,cut,{x:1,y:2,z:3},.51,1,[.8,.97,1])
  return {library,resident,draw}
}

test('two shoots of one plant can change tier in opposite directions without sharing a mask',()=>{
  const {library,resident}=fixture()
  const a={},b={}
  library.shoots=new WeakMap()
  for(const id of [70,71,72]) resident(id)
  let rows:number[][]
  library.submit=({id},p,yaw,scale,tint,pitch,hidden,cut=0)=>{
    rows.push([id,cut])
    return true
  }
  function present(time:number,levels:number[]) {
    library.frame++
    library.time=time
    return levels.map((id,i)=>{
      rows=[]
      assert(library.plant(id,vec(1,0,-9),i,14,[1,1,1],true,i===2?b:a,i===2?1:i+1))
      return rows
    })
  }
  const start=[71,70,72],target=[70,71,72]
  const initial=present(0,start)
  assert.deepEqual(initial,[[[71,0]],[[70,0]],[[72,0]]])
  assert.deepEqual(present(.02,target),initial)
  const advance=present(.07,target)
  const cut=advance[0][1][1]
  assert(cut>.05 && cut<.49)
  assert.deepEqual(advance,[[[71,-cut],[70,cut]],[[70,-cut],[71,cut]],[[72,0]]])
  assert.deepEqual(present(.07,target),advance)
  const retreat=present(.09,start)
  assert.equal(retreat[0][0][0],71)
  assert(retreat[0][0][1]<0 && retreat[0][0][1]>-cut)
  assert.deepEqual(present(.14,start),initial)
  present(.17,target)
  library.frame++ // A plant that has left the frame does not replay an old approach.
  assert.deepEqual(present(.18,target),[[[70,0]],[[71,0]],[[72,0]]])
})

test('eviction during a change leaves one complete shoot on later draws',()=>{
  const {library,resident}=fixture()
  library.shoots=new WeakMap()
  resident(71)
  resident(72)
  const host={}
  let rows=[]
  library.submit=({id},p,yaw,scale,tint,pitch,hidden,cut=0)=>{
    rows.push([id,cut])
    return true
  }
  function present(id:number) {
    rows=[]
    library.frame++
    library.time=library.frame/24
    assert(library.plant(id,vec(),0,14,[1,1,1],true,host,1))
    return rows
  }
  present(72)
  present(71)
  assert.equal(present(71).length,2)
  library.records.delete(72)
  for(let i=0;i<3;i++) assert.deepEqual(present(71),[[71,0]])
})

test('offscreen casters keep the lit material path without reporting a sighting',()=>{
  const {library,resident}=fixture()
  library.uniforms={uFixture:{value:-1}}
  library.populations=new Map()
  const scene=new T.Scene()
  const terrain=new T.Mesh()
  scene.add(terrain)
  resident(12)
  const record=library.records.get(12)
  record.kind='tissue'
  record.paired=false
  assert.equal(library.populate(scene,null),false)
  for(const hidden of [false,true,true,false]) {
    scene.clear()
    scene.add(terrain)
    library.populations.clear()
    record.group?.begin()
    assert(library.instance(12,vec(.5,0,hidden?4:-4),0,1,[1,1,1],'tissue',0,hidden))
    assert.equal(library.populate(scene,null),true)
    assert.equal(scene.children.length,2)
    const obj=scene.children[1]
    assert.equal(obj.count,hidden?0:1)
    assert.equal(obj.userData.casters,1)
    assert.equal(library.populations.get(12),hidden?undefined:1)
  }
  record.group.begin()
  scene.clear()
  library.populations.clear()
  assert.equal(library.populate(scene,null),false)
  record.group.dispose()
  assert.equal(library.meshBytes,0)
})

function surface(name:string,x:number,mapped=true) {
  const material=new T.MeshStandardMaterial({normalMap:mapped?new T.Texture():null})
  material.name=name
  const mesh=new T.Mesh(new T.BoxGeometry(),material)
  mesh.position.x=x
  return mesh
}

test('rigid placement keeps its own detail textures alive without another instance',()=>{
  const {library,resident}=fixture()
  const uses:number[][]=[[],[]]
  library.instances=[]
  library.surfaces={use:(frame:number)=>uses[0].push(frame)}
  library.minerals={use:(frame:number)=>uses[1].push(frame)}
  const scene=new T.Scene(),origin=vec(0,1,-2)
  const draw=(id:number)=>library.place(scene,id,origin,0,0,1)
  assert.equal(draw(10),undefined)
  resident(10)
  const record=library.records.get(10)
  record.kind='rigid'
  record.assets.alloy=true
  assert.equal(draw(10).id,10)
  library.frame=300
  record.assets.masonry=true
  assert.equal(draw(11).id,10)
  assert.deepEqual(uses,[[1],[]])
  assert.equal(draw(10).id,10)
  assert.deepEqual(uses,[[1,300],[300]])
  library.frame=301
  library.uniforms={uFixture:{value:-1}}
  record.assets.root=new T.Group()
  record.assets.root.add(surface('m27',0),surface('m26',.08))
  library.populations=new Map()
  assert(library.instance(10,origin,0,1,[1,1,1]))
  assert.deepEqual(uses,[[1,300],[300]])
  library.populate(scene,null)
  assert.deepEqual(uses,[[1,300,301],[300,301]])
  record.group.dispose()
})

test('only visible mapped copies request detail, including during fallback after failure',()=>{
  const {library,resident}=fixture()
  const scene=new T.Scene()
  const camera=new T.PerspectiveCamera(64,1,.1,40)
  const frustum=new T.Frustum().setFromProjectionMatrix(camera.projectionMatrix)
  const uses:number[][]=[[],[]]
  library.surfaces={use:(frame:number)=>uses[0].push(frame)}
  library.minerals={use:(frame:number)=>uses[1].push(frame)}
  library.uniforms={uFixture:{value:-1}}
  library.populations=new Map()
  resident(11)
  const record=library.records.get(11)
  record.kind='rigid'
  record.soft=record.paired=false
  const root=new T.Group()
  root.add(surface('m20',0),surface('m26',20),surface('m26',0,false))
  record.assets={root,alloy:true,masonry:true}
  const place=(x:number,id=10,shadow=false)=>{
    library.frame++
    scene.clear()
    record.group?.begin()
    assert(library.instance(id,vec(x,0,-4),0,1,[1,1,1],'rigid',0,shadow))
    library.populate(scene,frustum)
  }
  place(0)
  assert.deepEqual(uses,[[],[]])
  library.records.get(10).retry=240
  place(0)
  assert.deepEqual(uses,[[3],[]])
  place(-20)
  assert.deepEqual(uses,[[3],[4]])
  place(0,10,true)
  assert(scene.children.some((o:any)=>o.castShadow && o.userData.casters))
  place(-20,11)
  place(-55)
  assert.deepEqual(uses,[[3],[4]])
  // A visible coarse copy shares the batch with a hidden detail
  // request. It must not pull the detail maps into memory.
  record.group.begin()
  library.frame++
  assert(library.instance(10,vec(-60,0,-4),0,1,[1,1,1]))
  assert(library.instance(11,vec(0,0,-4),0,1,[1,1,1]))
  library.populate(scene,frustum)
  assert.deepEqual(uses,[[3],[4]])
  place(0)
  assert.deepEqual(uses,[[3,9],[4]])
  root.add(surface('m70',55))
  record.group.dispose()
  record.group=undefined
  place(-55)
  assert.deepEqual(uses,[[3,9],[4,10]])
  record.group.dispose()
})

test('independent pitch and roll start from each exported pivot on reuse',()=>{
  const {library,resident}=fixture()
  library.instances=[]
  resident(10)
  const rec=library.records.get(10),hub=new T.Group()
  hub.name='g03'
  hub.position.set(2,5,1)
  rec.assets.root.add(hub)
  const scene=new T.Scene()
  const pose=()=>{ rec.draws=0; return library.place(scene,10,vec(),0,0,1) }
  const first=pose(),part=first.obj.getObjectByName('g03')
  assert(first.joint(3,.22,1,0,-2,.71))
  assert(first.changed)
  assert.deepEqual(part.position.toArray(),[3,5,-1])
  assert.deepEqual(part.rotation.toArray(),[.71,0,.22,'XYZ'])
  const next=pose()
  assert(next.joint(3,.22,1,0,-2,.71))
  assert(!next.changed)
  assert(next.joint(3,.22,1,0,-2))
  assert(next.changed)
  assert.equal(part.rotation.x,0)
  assert(next.joint(3))
  assert.deepEqual(part.position.toArray(),[2,5,1])
  assert(!next.joint(4,.23))
})

test('pending partners use a complete resident model without a cut or a duplicate',()=>{
  for(const id of [10,11,12]) {
    const {library,resident,draw}=fixture()
    assert(!draw(10,.42))
    resident(id)
    assert(draw(10,.42))
    const group=library.records.get(id).group
    assert.equal(group.count,1)
    assert.equal(group.parts[0].obj.geometry.attributes.tierCut.getX(0),0)
    assert(group.casts)
    group.dispose()
  }
})

test('a shared stream gives an overlapping pair one complete shadow',()=>{
  for(const coarse of [false,true]){
    const {library,resident,draw}=fixture()
    resident(10)
    resident(11)
    if(coarse) resident(12)
    assert(draw(10,.375))
    assert(draw(10,0))
    const scene=new T.Scene()
    const group=(id:number)=>library.records.get(id).group
    for(const {group:g} of library.records.values()) g.submit(scene)
    assert.equal(group(10).count,2)
    assert.equal(group(10).parts[0].obj.geometry.attributes.tierCut.getX(0),.375)
    assert.equal(group(11).parts[0].obj.geometry.attributes.tierCut.getX(0),-.375)
    const casting=scene.children.filter(obj=>obj.castShadow)
    assert.equal(casting.length,1)
    assert.equal(casting[0],group(coarse?12:11).parts[0].obj)
    assert.equal(casting[0].userData.casters,2)
    for(const {group:g} of library.records.values()) g.dispose()
  }
})

test('both ledges retain the slope while their silhouettes exchange coverage',()=>{
  for(const middle of [false,true]) {
    const {library,resident}=fixture()
    resident(10)
    if(middle) resident(11)
    resident(12)
    const origin={x:2,y:4,z:-1}
    assert(library.budding(10,.361,origin,.64,1.35,[1,1,1],false,-.822))
    const scene=new T.Scene()
    for(const {group} of library.records.values()) group?.submit(scene)
    assert.equal(scene.children.length,middle?3:2)
    for(const obj of scene.children) {
      const m=new T.Matrix4()
      obj.getMatrixAt(0,m)
      const n=new T.Vector3(0,1,0).transformDirection(m)
      const expected=new T.Vector3(0,1,0).applyAxisAngle(new T.Vector3(1,0,0),-.822)
        .applyAxisAngle(new T.Vector3(0,1,0),.64)
      assert(n.distanceTo(expected)<1e-6)
    }
    for(const {group} of library.records.values()) group?.dispose()
  }
})

test('both fan tiers bend in phase and cast one moving shadow',()=>{
  const {library}=fixture()
  library.uniforms={uFrame:{value:{}},uEye:{value:{}}}
  library.request(10,'flow',true)
  library.request(11,'flow',true)
  for(const rec of library.records.values()) rec.assets={root:new T.Mesh(new T.BoxGeometry(),new T.MeshStandardMaterial())}
  assert(library.budding(10,.625,{x:1,y:0,z:-2},.4,2,[1,1,1],true))
  const scene=new T.Scene()
  for(const rec of library.records.values()){
    assert(rec.paired && rec.soft)
    rec.group.submit(scene)
  }
  const [near,far]=scene.children
  assert(!near.castShadow && far.castShadow)
  for(const obj of scene.children){
    const probe=(m:InstanceType<typeof T.Material>)=>{
      const shader={uniforms:{},vertexShader:'void main() {\n#include <begin_vertex>\n}',fragmentShader:'void main() {}'}
      m.onBeforeCompile(shader)
      return shader.vertexShader
    }
    const surface=probe(obj.material)
    const depth=probe(obj.customDepthMaterial)
    assert.match(surface,/tierCut/)
    for(const program of [surface,depth,surfaceVS]) assert(program.includes(fanCurrent))
    for(const program of [surface,depth]){
      assert.match(program,/warp=fanWarp\(axis,instanceMatrix/)
      assert.match(program,/transformed.z\+=warp.x/)
    }
    assert.match(surfaceVS,/warp=fanWarp\(p\*\.8,center.xz/)
    assert.match(surfaceVS,/p.z\+=1.25\*warp.x/)
    assert(!depth.includes('tierCut'))
  }
  for(const {group:g} of library.records.values()) g.dispose()
})

test('the projected fan changes thickness continuously without eager near requests',()=>{
  const plant={p:vec(),model:'fan',size:1,phase:.4,tone:1,yaw:0,pitch:0}
  function project(height:number) {
    let draw
    const r={eye:vec(0,0,1),canvas:{height},sy:.5,visible:()=>true,assets:{
      budding(id:number,cut:number,_p:unknown,_yaw:number,_size:number,_pigment:unknown,sway:boolean){
        draw={id,cut,sway}
        return true
      }
    }}
    colony(r as unknown as Renderer,plant,1,1)
    return draw
  }
  assert.equal(project(26),undefined)
  for(const [pixels,id,cut] of [[27,22,0],[61,22,0],[66,21,.5],[71,21,0],
    [242,21,0],[304,21,0],[337,20,.5],[370,20,0],[634,20,0]])
    assert.deepEqual(project(pixels),{id,cut,sway:true})
})

test('the lightest requested soft tier enters the network before detail in the same draw',async t=>{
  const requests:string[]=[]
  t.mock.method(globalThis,'fetch',(url:string,{signal}:{signal:AbortSignal})=>{
    requests.push(url)
    return new Promise((_,fail)=>signal.addEventListener('abort',()=>fail(signal.reason),{once:true}))
  })
  const lib=new Library({})
  lib.shore.use(0)
  lib.request(10,'budding')
  lib.request(12,'budding')
  assert.equal(lib.pending,3)
  await Promise.resolve()
  assert.deepEqual(requests.slice(0,1),['c'])
  assert.deepEqual(requests.slice(1).sort(),['a','s1','s2'])
  lib.reset()
  await new Promise(resolve=>setImmediate(resolve))
  assert.equal(lib.pending,0)
  assert.equal(lib.failures,0)
  // Reset before the microtask cannot issue work for the old world.
  lib.request(11,'budding')
  lib.shore.use(1)
  lib.reset()
  await new Promise(resolve=>setImmediate(resolve))
  assert.equal(requests.length,4)
  assert.equal(lib.pending,0)
  assert.equal(lib.failures,0)
})

test('a closer instance releases only an unused intermediate after promotion',()=>{
  const lib=new Library({})
  lib.load=()=>{}
  let releases=0
  lib.request(11,'rigid')
  const mid=lib.records.get(11)
  lib.meshBytes=42
  lib.textureBytes=7
  mid.assets={meshBytes:32,textureBytes:5,dispose(){releases++}}
  assert.equal(lib.request(10,'rigid'),mid)
  const fine=lib.records.get(10)
  lib.frame=40
  fine.used=lib.frame
  lib.releaseProxy(10)
  assert.equal(lib.records.get(11),mid)
  fine.assets={meshBytes:10,textureBytes:2,dispose(){}}
  for(let i=0;i<90;i++) {
    lib.frame++
    lib.request(10,'rigid')
    if(!(i%18)) lib.request(11,'rigid')
    lib.releaseProxy(10)
  }
  assert.equal(releases,0)
  lib.frame+=40
  lib.releaseProxy(10)
  assert.equal(releases,0)
  lib.request(10,'rigid')
  lib.releaseProxy(10)
  assert.equal(releases,1)
  assert.equal(lib.meshBytes,10)
  assert.equal(lib.textureBytes,2)
  assert(!lib.records.has(11))
  assert(mid.controller.signal.aborted)
  assert.equal(lib.request(11,'rigid'),fine)
  lib.reset()
  assert.equal(lib.meshBytes+lib.textureBytes,0)
})

test('a retired instance stays out of fallback and returns without a second read',()=>{
  const lib=new Library({})
  let loads=0,released=0,disposed=0
  lib.load=()=>{loads++}
  lib.begin(1)
  lib.request(11,'rigid')
  const mid=lib.records.get(11)
  mid.lease={storage:[{bytes:80}],release(){released++}}
  mid.assets={meshBytes:45,textureBytes:0,dispose(){disposed++}}
  lib.meshBytes=45
  for(let j=1;j<=301;j++)lib.begin(1+j/60)
  assert.equal(lib.records.size,0)
  assert.equal(lib.recent.bytes,125)
  assert.equal(lib.meshBytes,45)
  assert.equal(lib.request(10,'rigid'),undefined)
  assert.equal(lib.request(11,'rigid'),mid)
  assert.equal(loads,2)
  assert.equal(mid.used,lib.frame)
  assert.equal(lib.recent.bytes,0)
  assert.equal(lib.meshBytes,45)
  assert.equal(disposed+released,0)
  lib.begin(7)
  lib.drop(mid)
  lib.reset()
  assert.equal(lib.recent.bytes+lib.meshBytes,0)
  assert.equal(released,1)
  assert.equal(disposed,1)
  assert(mid.controller.signal.aborted)
  lib.request(11,'rigid')
  assert.equal(loads,3)
  lib.reset()
})

test('the arriving forest casts through the same moving complementary silhouette',()=>{
  for(const name of ['m06','m07','m61','m62']) {
    const m=new T.MeshStandardMaterial()
    m.name=name
    const axis=new T.Mesh(new T.BoxGeometry(),m)
    const u={uFrame:{value:{}},uEye:{value:{}}}
    const c=new Colonies(axis,()=>{},u,true)
    const scene=new T.Scene()
    c.plant(vec(1,2,-2),0,1,[1,1,1],0,-.43)
    c.submit(scene)
    const obj=scene.children[0]
    assert(obj.customDepthMaterial.userData.stipe)
    for(const mat of [obj.material,obj.customDepthMaterial]) {
      const shader={uniforms:{},vertexShader:'void main() {\n#include <begin_vertex>\n}',fragmentShader:'void main() {}'}
      mat.onBeforeCompile(shader)
      assert(shader.vertexShader.includes('tierCut') && shader.vertexShader.includes('kelpSample'))
      assert(shader.fragmentShader.includes('discard'))
      assert.equal(shader.fragmentShader.includes('#define KELP_SHOOT'),
        mat===obj.material && (name==='m06' || name==='m07'))
      assert.equal(shader.uniforms.uFrame,u.uFrame)
    }
    c.dispose()
  }
})

test('an early near blade cannot be replicated across all pending distant stands',()=>{
  const {library}=fixture()
  const request=(id:number)=>library.request(id,'flow',true)
  const arrive=(id:number)=>{
    request(id)
    const rec=library.records.get(id)
    rec.assets={root:new T.Mesh()}
    return rec
  }
  const near=arrive(70)
  assert.equal(request(70),near)
  assert(!request(72))
  assert(!request(71))
  const far=arrive(72)
  assert.equal(request(71),far)
  assert.equal(request(70),near)
  near.assets=undefined
  assert.equal(request(70),far)
  const middle=arrive(71)
  assert.equal(request(70),middle)
  assert.equal(request(72),far)
})
