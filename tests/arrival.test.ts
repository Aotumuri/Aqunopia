import { test } from 'node:test'
import assert from 'node:assert/strict'
import { registerHooks } from 'node:module'
import { pathToFileURL } from 'node:url'
import { aliases } from '../tools/libraries.mjs'
import { tight,open } from '../src/geometry/recruits.ts'
import { vec } from '../src/core/math.ts'
import { envelope } from '../src/world/envelope.ts'
import { table } from '../src/world/sections.ts'
import { profiles } from '../src/world/profiles.ts'
import { separation } from '../src/world/solids.ts'

const hooks=registerHooks({
  resolve(key,context,next) {
    if(Object.hasOwn(aliases,key))
      return {url:pathToFileURL(aliases[key]).href,shortCircuit:true}
    return next(key,context)
  },
})
const T=await import('three')
const massive=[50,4210,4220,4230]
const thickets=[10,230,240]
const layered=[...massive,...thickets,4240,40,4130,220,4120]
const urls=Object.fromEntries([...layered,4060,4070,4080,4090,4100,4110,4140,4150,4160].flatMap(k=>[k,k+1,k+2].map(i=>[i,'sample'])))
Reflect.set(globalThis,'MODEL_JSON',JSON.stringify(urls))
const { Library }=await import('../src/render/library.mjs')
Reflect.deleteProperty(globalThis,'MODEL_JSON')
hooks.deregister()

function stone(base:number,pitch=0) {
  const lib=new Library({})
  lib.load=()=>{}
  function frame(time:number,id=base,cut=0) {
    lib.begin(time)
    const branch=base===220 || base===4120
    const method=massive.includes(base)?'mantle':thickets.includes(base)?'thicket':
      base===4240?'vase':branch?'bush':base===40 || base===4130?'plate':'outcrop'
    assert(lib[method](id,cut,vec(0,0,-4),.35,1,[1,1,1],pitch))
    return [...lib.records.values()].filter(r=>r.group?.count).map(r=>{
      const g=r.group.parts[0].obj.geometry
      return [r.id,g.attributes.tierCut.getX(0)]
    })
  }
  const arrive=(id:number)=>{
    const model=new T.Mesh(new T.BoxGeometry(),new T.MeshStandardMaterial())
    const rec=lib.local(id,model)
    rec.layered=layered.includes(base)
    rec.kind=rec.layered?'layered':'budding'
  }
  return {lib,frame,arrive}
}

test('interpolated supports fill the same contact and release without a network response',()=>{
  for(const [base,name] of [
    [4060,'rubble'],[4070,'spur'],[4080,'talus'],[4090,'marl'],[4100,'spar'],[4110,'ledge'],
  ] as const) {
    const {lib,frame}=stone(base)
    assert.deepEqual(frame(15),[[base+3,0]])
    const ref=lib.records.get(base+3)
    const mesh=ref.assets.root
    const g=mesh.geometry,p=g.attributes.position
    const shape=envelope(vec(),profiles[name],1,0)
    assert(p.count<65535 && g.attributes.color.count===p.count)
    assert.equal(g.attributes.color.itemSize,4)
    assert(g.index.array.every((v:number)=>v>=0 && v<p.count))
    for(let i=0;i<p.count;i++) {
      const v=vec(p.getX(i),p.getY(i),p.getZ(i))
      assert(separation(shape,v)<0)
      assert.equal(g.attributes.color.getW(i),1)
    }
    const ray=new T.Raycaster(new T.Vector3(),new T.Vector3(0,-1,0))
    for(const x of [-.052,0,.052]) for(const z of [-.052,0,.052]) {
      ray.ray.origin.set(x,1,z)
      const hit=ray.intersectObject(mesh)[0]
      assert(hit)
      if(base<4090) assert(hit.point.y>.013 && hit.point.y<.078)
      else assert(hit.point.y>-.009 && hit.point.y<.17)
    }
    const bytes=lib.meshBytes
    assert(bytes>0 && lib.textureBytes===0)
    frame(15.1,base+1,.71)
    assert.equal(lib.meshBytes,bytes)
    assert.equal(ref,lib.records.get(base+3))
    for(let i=0;i<301;i++) lib.begin(15.1+i/60)
    assert.equal(lib.records.size,0)
    assert.equal(lib.meshBytes,0)
  }
})

test('each chimney has an opaque placeholder and no gap at either midway handoff',()=>{
  for(const id of [4140,4150,4160]) {
    const {frame,lib,arrive}=stone(id)
    assert.deepEqual(frame(0,id+1,.3),[[id+3,0]])
    const mesh=lib.records.get(id+3).assets.root
    assert.equal(mesh.material.name,'m83')
    assert.equal(mesh.material.transparent,false)
    arrive(id+2)
    assert.deepEqual(frame(.1,id+1,.3),[[id+3,0]])
    const mid=frame(.235,id+1,.3)
    assert.equal(mid.length,2)
    assert(Math.abs(mid.find(([k])=>k===id+2)[1]-.5)<1e-6)
    assert(Math.abs(mid.find(([k])=>k===id+3)[1]+.5)<1e-6)
    arrive(id+1)
    assert.deepEqual(frame(.41,id+1,.37).sort(),
      [[id+1,Math.fround(.37)],[id+2,Math.fround(-.37)]])
    lib.reset()
    assert.equal(lib.meshBytes,0)
  }
})

test('the first complete shelf replaces an uninterrupted preview with complementary coverage',()=>{
  const {lib,frame,arrive}=stone(4060)
  assert.deepEqual(frame(1),[[4063,0]])
  arrive(4060)
  assert.deepEqual(frame(1.05),[[4063,0]])
  const half=frame(1.185)
  assert.equal(half.length,2)
  assert.deepEqual(half.find(([id])=>id===4060),[4060,.5])
  assert.deepEqual(half.find(([id])=>id===4063),[4063,-.5])
  assert.deepEqual(frame(1.33),[[4060,0]])
  arrive(4061)
  assert.deepEqual(frame(1.471,4060,.25),[[4060,.25],[4061,-.25]])
  lib.reset()
  assert.equal(lib.meshBytes,0)
})

test('paused or revisited views present the settled shelf immediately',()=>{
  for(const time of [3.5,3.57,28]) {
    const {lib,frame,arrive}=stone(4070)
    frame(3.5)
    if(time===3.57) lib.begin(3.55)
    arrive(4070)
    assert.deepEqual(frame(time),[[4070,0]])
    lib.reset()
    assert.equal(lib.meshBytes,0)
  }
})

test('the lamp and sun follow the same arrival while the cheap caster is resident',()=>{
  const {lib,frame,arrive}=stone(4080)
  const preview=4083,coarse=4082
  frame(1)
  arrive(4080)
  arrive(coarse)
  frame(1.03)
  frame(1.165)
  const scene=new T.Scene()
  lib.populate(scene,null)
  const obj=(k:number)=>lib.records.get(k).group.parts[0].obj
  const cut=(k:number)=>obj(k).geometry.attributes.tierCut.getX(0)
  assert(obj(preview).castShadow && obj(coarse).castShadow)
  assert(!obj(4080).castShadow)
  assert.equal(cut(preview),-.5)
  assert.equal(cut(4080),.5)
  assert.equal(cut(coarse),.5)
  const shared=obj(coarse).customDepthMaterial
  assert.equal(shared,obj(preview).customDepthMaterial)
  assert.equal(shared,lib.depth.get(false))
  assert.notEqual(shared,lib.depth.get(true))
  let retired=0
  for(const k of [coarse,preview]){
    const m=obj(k).customDepthMaterial
    assert(m.isMeshDepthMaterial)
    assert(m.customProgramCacheKey().endsWith('-paired'))
    m.addEventListener('dispose',()=>retired++)
  }
  frame(1.35)
  scene.clear()
  lib.populate(scene,null)
  assert(!obj(coarse).customDepthMaterial)
  assert.equal(cut(coarse),0)
  assert(!scene.children.includes(obj(preview)))
  lib.reset()
  assert.equal(retired,2)
  assert.equal(lib.depth.variants.size,0)
  assert.equal(lib.meshBytes,0)
})

test('inclined branches, shelves and their previews use identical local axes',()=>{
  for(const base of [...layered,4090,4100,4110]) {
    const pitch=base===4100?.252:-.324
    const {lib,frame,arrive}=stone(base,pitch)
    const expected=new T.Matrix4().makeRotationY(.35).multiply(new T.Matrix4().makeRotationX(pitch))
    expected.setPosition(0,0,-4)
    function check(id:number) {
      const m=new T.Matrix4()
      lib.records.get(id).group.parts[0].obj.getMatrixAt(0,m)
      for(let i=0;i<16;i++) assert(Math.abs(m.elements[i]-expected.elements[i])<1e-6)
    }
    assert.deepEqual(frame(1),[[base+3,0]])
    check(base+3)
    arrive(base)
    frame(1.05)
    assert.equal(frame(1.185).length,2)
    check(base+3)
    check(base)
    assert.deepEqual(frame(1.33),[[base,0]])
    check(base)
    lib.reset()
  }
})

test('temporary crowns cover their measured axes at all three distances and expire',()=>{
  for(const [base,shape] of [[220,tight],[4120,open]] as const) {
    const {lib,frame}=stone(base,.517)
    for(let k=0;k<3;k++) {
      frame(4+k/60,base+k)
      const g=lib.records.get(base+3+k).assets.root.geometry
      const {position:p,color,normal}=g.attributes
      if(k===0) {
        assert.equal(shape.tips.length,shape.leaders.length/11*14*4)
        assert(p.count>shape.leaders.length/11*14*15)
      }
      assert.equal(new Set(g.index.array).size,p.count)
      for(let i=0;i<p.count;i++) {
        assert(Math.hypot(p.getX(i),p.getY(i)-.096,p.getZ(i))<.219)
        assert(Math.abs(Math.hypot(normal.getX(i),normal.getY(i),normal.getZ(i))-1)<.009)
        assert.equal(color.getW(i),1)
      }
      for(const i of g.index.array) assert(i<p.count)
    }
    assert.equal(lib.textureBytes,0)
    for(let i=0;i<301;i++) lib.begin(4.42+i/60)
    assert.equal(lib.records.size,0)
    assert.equal(lib.meshBytes,0)
  }
})

test('temporary branches stay inside each envelope and move to smaller complete meshes',()=>{
  for(const [base,key] of [[10,'branch'],[230,'table'],[240,'digits']] as const) {
    const {lib,frame}=stone(base)
    const shape=envelope(vec(),profiles[key],1,0,0,key==='table'?table:undefined)
    let count=65536
    for(let i=0;i<3;i++){
      frame(2+i/60,base+i)
      const g=lib.records.get(base+3+i).assets.root.geometry
      const {position:p,color,normal}=g.attributes
      assert.equal(color.count,p.count)
      assert(p.count<count && p.count>0)
      count=p.count
      assert.equal(g.index.array.length%3,0)
      assert.equal(!!g.attributes.uv,!i)
      if(!i) assert(g.attributes.uv.array.every(Number.isFinite))
      assert.equal(new Set(g.index.array).size,p.count)
      for(let j=0;j<p.count;j++) {
        assert(separation(shape,vec(p.getX(j),p.getY(j),p.getZ(j)))<0)
        assert(Math.abs(Math.hypot(normal.getX(j),normal.getY(j),normal.getZ(j))-1)<.009)
        assert.equal(color.getW(j),1)
      }
      for(const j of g.index.array) assert(j<p.count)
    }
    lib.reset()
    assert.equal(lib.meshBytes+lib.textureBytes,0)
  }
})

test('temporary plates have complete indices and normals at each stage of arrival',()=>{
  for(const [base,key] of [[40,'whorl'],[4130,'plate']] as const) {
    const {lib,frame}=stone(base,.43)
    const shape=envelope(vec(),profiles[key],1,0)
    let retired=0
    for(let i=0;i<3;i++) {
      frame(2+i/60,base+i)
      const {geometry:g,material:m}=lib.records.get(base+3+i).assets.root
      const {position:p,color,normal,uv}=g.attributes
      if(!i) {
        assert(lib.textureBytes>0)
        assert(uv && uv.count===p.count)
        assert(uv.array.every(Number.isFinite))
        for(const map of [m.map,m.normalMap]) {
          assert(map?.isDataTexture && map.generateMipmaps)
          map.addEventListener('dispose',()=>retired++)
        }
      } else assert(!uv && !m.map && !m.normalMap)
      assert(p.count<65535 && color.count===p.count && normal.count===p.count)
      assert.equal(new Set(g.index.array).size,p.count)
      for(let j=0;j<p.count;j++) {
        const v=vec(p.getX(j),p.getY(j),p.getZ(j))
        assert(separation(shape,v)<0)
        assert(Math.abs(Math.hypot(normal.getX(j),normal.getY(j),normal.getZ(j))-1)<.009)
        assert.equal(color.getW(j),1)
      }
      for(const j of g.index.array) assert(j<p.count)
    }
    lib.reset()
    assert.equal(retired,2)
    assert.equal(lib.meshBytes,0)
    assert.equal(lib.textureBytes,0)
  }
})

test('distance and arrival coverage stay independent as each coral resolves',()=>{
  for(const base of layered) {
    const {lib,frame,arrive}=stone(base,.733)
    const pair=(id:number)=>{
      const g=lib.records.get(base+id).group
      const cut=g.parts[0].obj.geometry.attributes.tierCut
      assert.equal(cut.itemSize,2)
      assert(!g.casts)
      return [cut.getX(0),cut.getY(0)]
    }
    const checkShadow=()=>{
      const scene=new T.Scene()
      lib.populate(scene,null)
      let casts=0
      for(const o of scene.children as InstanceType<typeof T.InstancedMesh>[])
        if(o.castShadow) casts+=o.userData.casters
      assert.equal(casts,1)
    }
    frame(2,base,.75)
    assert.equal(pair(3)[1],.75)
    assert.equal(pair(4)[1],-.75)
    checkShadow()
    arrive(base+2)
    frame(2.02,base,.75)
    frame(2.155,base,.75)
    const proxy=lib.records.get(base+5).group
    const actual=lib.records.get(base+2).group
    assert(Math.abs(proxy.shadowCopies[0].cut+.5)<1e-12)
    assert.equal(actual.shadowCopies[0].cut,-proxy.shadowCopies[0].cut)
    assert(proxy.arriving && actual.arriving)
    assert(!lib.records.get(base).group)
    frame(2.34,base,.75)
    checkShadow()
    arrive(base+1)
    frame(2.37,base,.75)
    frame(2.505,base,.75)
    assert.deepEqual(pair(1),[.5,-.75])
    assert.deepEqual(pair(4),[-.5,-.75])
    assert.equal(pair(3)[1],.75)
    checkShadow()
    arrive(base)
    frame(2.64,base,.75)
    frame(2.775,base,.75)
    assert.deepEqual(pair(0),[.5,.75])
    assert.deepEqual(pair(3),[-.5,.75])
    assert.deepEqual(pair(1),[0,-.75])
    checkShadow()
    const peak=lib.meshBytes
    frame(2.93,base,.75)
    assert.deepEqual(pair(0),[0,.75])
    assert.deepEqual(pair(1),[0,-.75])
    checkShadow()
    frame(2.95,base,.75)
    assert(lib.meshBytes<peak)
    for(const i of [3,4,5]) assert(!lib.records.has(base+i))
    lib.reset()
    assert.equal(lib.meshBytes,0)
  }
})

test('each seabed map fades from the frame it becomes available',async()=>{
  const u:Record<string,{value:number}>={}
  const lib=new Library(u)
  const ready=(maps:typeof lib.shore)=>{
    maps.urls=['color','relief']
    maps.read=async()=>new Uint8Array([1])
    maps.decode=async()=>({width:16,height:16,close(){}})
    return maps.use(lib.frame)
  }
  lib.begin(2)
  await ready(lib.shore)
  lib.begin(2.1)
  assert.equal(u.uShore.value,0)
  await ready(lib.sediment)
  lib.begin(2.22)
  assert(Math.abs(u.uShore.value-.5)<1e-7)
  assert.equal(u.uSediment.value,0)
  await ready(lib.coast)
  lib.begin(2.34)
  assert(Math.abs(u.uShore.value-1)<1e-7)
  assert(Math.abs(u.uSediment.value-.5)<1e-7)
  assert.equal(u.uCoast.value,0)
  lib.begin(2.75)
  for(const k of ['uCoast','uSediment','uShore']) assert.equal(u[k].value,1)
  lib.reset()
  for(const k of ['uCoast','uSediment','uShore']) assert.equal(u[k].value,0)
  assert.equal(lib.textureBytes,0)
  lib.begin(9)
  await ready(lib.shore)
  lib.begin(9)
  assert.equal(u.uShore.value,1,'a still view shows the finished material')
  lib.reset()
})

test('load only the shared stone pair on approach to the deep bed',()=>{
  const lib=new Library({})
  function requests(cold:number,depth:number,clearance:number,detail=true) {
    const loads:string[]=[]
    for(const key of ['shore','sediment','coast'] as const)
      lib[key].use=async()=>{loads.push(key)}
    lib.shelf(cold,depth,clearance,detail)
    return loads.sort()
  }
  assert.deepEqual(requests(.7,380,28),[])
  assert.deepEqual(requests(.14,445,1,false),[])
  assert.deepEqual(requests(.16,445,3),['coast'])
  assert.deepEqual(requests(.94,436,4),['coast'])
  assert.deepEqual(requests(.91,56,4),['coast','sediment'])
  assert.deepEqual(requests(.1,16,5),['sediment','shore'])
  assert.deepEqual(requests(.37,16,5),['sediment','shore'])
  lib.reset()
})

test('a near mantle prepares the middle surface while borrowing the atlas from its stage',()=>{
  for(const [i,base] of massive.entries()) {
    const {lib,frame,arrive}=stone(base)
    frame(0)
    const prepared=lib.records.get(base+1)
    assert(prepared?.layered && !lib.records.has(base+4))
    const g=lib.records.get(base+3).assets.root.geometry
    const {position:p,uv,normal}=g.attributes
    assert.equal(uv.count,p.count)
    assert.equal(normal.count,p.count)
    assert.equal(lib.textureBytes,0)
    assert.equal(new Set(g.index.array).size,p.count)
    for(let j=0;j<p.count;j++) {
      assert.equal(Math.floor(2*uv.getX(j)),i%2)
      assert.equal(Math.floor(2*uv.getY(j)),Math.floor(i/2))
    }
    for(const id of [base,base+1,base+2]) arrive(id)
    frame(.01)
    frame(.35,base,.535)
    frame(.38,base+1)
    assert(!lib.records.has(base+4))
    assert(!lib.records.has(base+3))
    lib.reset()
    assert.equal(lib.meshBytes,0)
    assert.equal(lib.textureBytes,0)
  }
})

test('small distant colonies do not request either finer tier',()=>{
  for(const base of [...massive,...thickets,4240]) {
    const {lib,frame}=stone(base)
    frame(1,base+2)
    assert.deepEqual([...lib.records.keys()].sort(),[base+2,base+5].sort())
    lib.reset()
  }
})

test('idle fronds match the moving crowns and the fixed roots without requesting the packet',async()=>{
  const lib=new Library({})
  const preflight=[]
  await lib.anticipate(300)
  assert.equal(lib.anticipated.size,0)
  lib.prepare=async(root,group)=>{
    assert.equal(group.capacity,0)
    assert.equal(group.count,0)
    const sample=group.sample()
    const fixed=sample.children.some(mesh=>mesh.material.name==='m08')
    assert.equal(group.depth.size,fixed?0:sample.children.length)
    preflight.push(sample.children.map(mesh=>{
      const {color,position}=mesh.geometry.attributes
      assert(mesh.isInstancedMesh && mesh.instanceColor)
      assert.equal(position.count,0)
      assert.equal(color.itemSize,4)
      mesh.dispose()
      return mesh.material.name
    }))
  }
  const stale=lib.anticipate(300)
  assert.equal(lib.pending,1)
  lib.reset()
  await stale
  assert.equal(preflight.length,0)
  await Promise.all([lib.anticipate(300),lib.anticipate(70),lib.anticipate(300)])
  assert.deepEqual(preflight,[['m61','m62'],['m06','m07']])
  await Promise.all([lib.anticipate(60),lib.anticipate(60)])
  assert.deepEqual(preflight[2],['m06','m07','m08'])
  assert.equal(preflight.length,3)
  assert.equal(lib.records.size,0)
  assert.equal(lib.meshBytes+lib.textureBytes,0)
  assert.equal(lib.pending+lib.requests+lib.failures,0)
})

test('the local holdfast wins if submitted before preparation starts',async()=>{
  const lib=new Library({})
  let linked=0
  lib.prepare=async()=>{ linked++ }
  const pending=lib.anticipate(60)
  assert.equal(lib.pending,1)
  assert.equal(lib.anticipate(60),undefined)
  lib.local(63,new T.Mesh(new T.BoxGeometry(),new T.MeshStandardMaterial()))
  await pending
  assert.equal(linked+lib.failures+lib.pending+lib.requests,0)
  assert(lib.records.has(63))
  lib.reset()
  assert.equal(lib.meshBytes+lib.textureBytes,0)
  await lib.anticipate(60)
  assert.equal(linked,1)
})

test('a turn retains linked meshes for five seconds with bounded lifetime on fast and frozen clocks',()=>{
  for(const [rate,end] of [[60,301],[90,450],[120,600],[240,601],[Infinity,301]]) {
    const {lib,arrive}=stone(230)
    lib.begin(8)
    arrive(230)
    const model=lib.records.get(230)
    lib.request(240,'layered')
    lib.local(73,new T.Mesh(new T.BoxGeometry(),new T.MeshStandardMaterial()))
    for(let i=1;i<end;i++) lib.begin(8+i/rate)
    assert.equal(lib.records.get(230),model)
    lib.begin(8+end/rate)
    assert.equal(lib.records.size,0)
    assert.equal(lib.meshBytes+lib.textureBytes,0)
  }
  const {lib,arrive}=stone(230)
  lib.begin(14)
  arrive(230)
  for(let i=1;i<=430;i++) lib.begin(14+i/120)
  assert.equal(lib.records.size,1)
  assert(lib.request(230,'layered'))
  for(let i=1;i<=301;i++) lib.begin(18)
  assert.equal(lib.records.size,1)
  for(let i=302;i<=601;i++) lib.begin(18)
  assert.equal(lib.records.size,0)
})
