import test from 'node:test'
import assert from 'node:assert/strict'
import { registerHooks } from 'node:module'
import { pathToFileURL } from 'node:url'
import { vec } from '../src/core/math.ts'
import { aliases } from '../tools/libraries.mjs'
import { load,T } from '../tools/skins.mjs'

const hooks=registerHooks({
  resolve(key,context,next) {
    if(Object.hasOwn(aliases,key))
      return {url:pathToFileURL(aliases[key]).href,shortCircuit:true}
    return next(key,context)
  },
})
const {Colonies}=await import('../src/render/colonies.mjs')
const {range}=await import('../src/render/radials.mjs')
hooks.deregister()

// Search a grid of anchors rather than comparing every triangle with
// every mouth. Work in the packed local frame shared by both templates.
function attachments() {
  const cell=(v:number)=>Math.floor(v*100)
  const key=(x:number,y:number,z:number)=>(x*256+y)*256+z
  const points=new Map<number,InstanceType<typeof T.Vector3>[]>()
  let total=0
  function add(p:InstanceType<typeof T.Vector3>) {
    const k=key(cell(p.x),cell(p.y),cell(p.z))
    if(!points.has(k)) points.set(k,[])
    points.get(k)!.push(p.clone())
    total++
  }
  function check(g:InstanceType<typeof T.BufferGeometry>,scale:number) {
    const triangle=new T.Triangle(),box=new T.Box3(),closest=new T.Vector3()
    const found=new Set<InstanceType<typeof T.Vector3>>()
    const epsilon=.00004/scale
    for(let i=0;i<g.index.count;i+=3){
      const {a,b,c}=triangle
      a.fromBufferAttribute(g.attributes.position,g.index.getX(i))
      b.fromBufferAttribute(g.attributes.position,g.index.getX(i+1))
      c.fromBufferAttribute(g.attributes.position,g.index.getX(i+2))
      box.setFromPoints([a,b,c]).expandByScalar(epsilon)
      for(let x=cell(box.min.x);x<=cell(box.max.x);x++)
        for(let y=cell(box.min.y);y<=cell(box.max.y);y++)
          for(let z=cell(box.min.z);z<=cell(box.max.z);z++){
            const nearby=points.get(key(x,y,z))
            if(!nearby) continue
            for(const p of nearby) if(!found.has(p) && box.containsPoint(p) &&
                triangle.closestPointToPoint(p,closest).distanceTo(p)<epsilon) found.add(p)
          }
    }
    assert(total>0)
    assert.equal(found.size,total,'some anchor centres missed the branch surface')
  }
  return {add,check}
}

test('all fan and branching coral mouths sit on their own decimated and quantized host surface',async()=>{
  for(const id of [10,20,21,230]){
    const tissue=id===10 || id===230?'m76':'m71'
    const root=await load(id)
    root.updateMatrixWorld(true)
    const matrix=new T.Matrix4(),p=new T.Vector3()
    const main=root.children.find(o=>o.material.name!==tissue)
    assert.deepEqual(main.scale.toArray(),Array(3).fill(id===230?.5:id===10?.75:1.25))
    const sites=attachments()
    for(const obj of root.children){
      if(obj===main) continue
      assert(obj.isInstancedMesh && obj.material.name===tissue)
      assert(obj.matrixWorld.equals(main.matrixWorld))
      for(let i=0;i<obj.count;i++){
        obj.getMatrixAt(i,matrix)
        sites.add(p.setFromMatrixPosition(matrix))
      }
    }
    sites.check(main.geometry,main.scale.x)
  }
})

test('local rotations, scales and dissolve survive batch growth and a second host',async()=>{
  const root=await load(20)
  let bytes=0
  const group=new Colonies(root,b=>bytes+=b,{uFrame:{},uEye:{}},true)
  const scene=new T.Scene()
  const matrix=new T.Matrix4(),original=new T.Matrix4()
  const p=new T.Vector3(),s=new T.Vector3(),q=new T.Quaternion()
  for(let i=0;i<5;i++)group.plant(vec(i,0,0),.319*i,1+.07*i,[1,.9,.8],0,i/8)
  group.submit(scene,null)
  let organs=0
  for(const {source,copies,obj,layout,matrix:parent} of group.parts) {
    assert(obj.customDepthMaterial)
    assert.equal(obj.count,copies*5)
    if(!layout)continue
    assert.equal(copies,source.count)
    assert(parent.equals(source.matrixWorld))
    organs+=copies
    const {localSite:site,localTurn:turn,tierCut:cut}=obj.geometry.attributes
    assert.equal(cut.meshPerAttribute,copies)
    assert.equal(cut.getX(4),.5)
    assert.equal(obj.instanceMatrix.meshPerAttribute,copies)
    for(let i=0;i<copies;i++){
      const j=copies*4+i
      source.getMatrixAt(i,original)
      p.fromBufferAttribute(site,j)
      s.setScalar(site.getW(j))
      q.fromBufferAttribute(turn,j)
      assert(Math.abs(q.length()-1)<1.e-6)
      matrix.compose(p,q,s)
      assert(matrix.elements.every((v,k)=>Math.abs(v-original.elements[k])<.000002))
    }
  }
  assert(organs>0)
  assert.equal(bytes,8*(80*group.parts.length+32*organs))
  group.dispose()
  assert.equal(bytes,0)
})

test('only nearby colonies allocate radial tissue, with no shadow duplicates',async()=>{
  const root=await load(10)
  let bytes=0
  const group=new Colonies(root,b=>bytes+=b,null,true)
  const scene=new T.Scene()
  for(let i=0;i<10;i++) group.plant(vec(0,-.36,3+i),0,1,[1,1,1])
  assert.equal(group.submit(scene,null),10)
  assert.equal(scene.children.length,1)
  assert.equal(bytes,16*80)
  group.begin()
  scene.clear()
  group.plant(vec(0,-.36,3),0,1,[1,1,1])
  group.plant(vec(0,-.72,3),0,2,[.36,1,1],0,.75)
  group.shadowCopies.push({offset:vec(0,-.36,1),yaw:0,size:1})
  assert.equal(group.submit(scene,null),2)
  assert.equal(scene.children.length,3)
  let expected=16*80
  assert.equal(group.parts[0].obj.userData.casters,3)
  for(const bed of group.beds){
    const {copies}=bed.part
    const {obj}=bed.draws[0]
    assert(obj.count>0 && obj.count<copies)
    assert(!obj.castShadow && !obj.userData.casters)
    assert.equal(obj.instanceColor.getX(0),Math.fround(.36))
    assert.equal(obj.geometry.attributes.tierCut.getX(0),.75)
    assert.equal(obj.instanceMatrix.meshPerAttribute,copies)
    assert(obj.material.customProgramCacheKey().includes('-paired-radial-'))
    expected+=80+32*copies
  }
  assert.equal(bytes,expected)
  group.begin()
  scene.clear()
  group.plant(vec(0,-.36,3),0,1,[1,1,1])
  group.submit(scene,null)
  assert.equal(scene.children.length,1)
  group.dispose()
  assert.equal(bytes,0)
})

test('axial cups and branches share both distance and loading masks',async()=>{
  for(const id of [10,230]){
    const root=await load(id)
    let bytes=0
    const group=new Colonies(root,n=>bytes+=n,null,true,true,id)
    const scene=new T.Scene()
    group.plant(vec(0,-.36,-.347),.224,1,[.76,1,1],0,.375,-.5)
    assert.equal(group.submit(scene,null),1)
    let expected=4*84
    assert(group.beds.length)
    for(const {part,draws} of group.beds){
      const {obj,cut}=draws[0]
      assert(obj.count>0)
      assert.deepEqual([cut.getX(0),cut.getY(0)],[.375,-.5])
      assert.equal(cut.meshPerAttribute,part.copies)
      assert(obj.material.customProgramCacheKey().includes('-layered-radial-'))
      expected+=84+part.layout.byteLength
    }
    assert.equal(bytes,expected)
    group.dispose()
    assert.equal(bytes,0)
  }
})

for(const id of [10,230]) test('visible cups survive turns and a return to colony '+id,async()=>{
  const root=await load(id)
  const group=new Colonies(root,()=>{},null,true)
  const scene=new T.Scene()
  const m=new T.Matrix4(),center=new T.Vector3()
  const sphere=new T.Sphere(),p=new T.Vector3()
  const camera=new T.PerspectiveCamera(54,1.44,.01,8)
  const frustum=new T.Frustum().setFromProjectionMatrix(camera.projectionMatrix)
  let earlier=0
  for(const [step,sign] of [-1,1,-1].entries()){
    scene.clear()
    group.begin()
    group.plant(vec(.31,-.684,sign*1.18),.516,1.91,[1,1,1])
    group.submit(scene,null,frustum)
    group.parts[0].obj.getMatrixAt(0,m)
    let total=0
    for(const {part,draws,count} of group.beds){
      const {layout,source}=part
      const {block}=draws[0]
      const drawn=new Set()
      for(let j=0;j<8*count;j+=8) drawn.add(block.array.slice(j,j+8).join(','))
      assert.equal(drawn.size,count)
      total+=count
      const position=source.geometry.attributes.position
      let radius=0
      for(let j=0;j<position.count;j++){
        p.fromBufferAttribute(position,j)
        radius=Math.max(radius,Math.hypot(p.x*1.078,p.y,p.z*1.078))
      }
      for(let j=0;j<layout.length;j+=8){
        center.fromArray(layout,j).applyMatrix4(m)
        if(center.length()>=1.91*range(layout[j+3])) continue
        sphere.set(center,radius*layout[j+3]*m.getMaxScaleOnAxis())
        if(frustum.intersectsSphere(sphere)) assert(drawn.has(layout.slice(j,j+8).join(',')))
      }
    }
    if(step===0) {assert(total>0);earlier=total}
    else assert.equal(total,step===1?0:earlier)
  }
  group.dispose()
})

test('whole colonies compact by parent while preserving each tier, tint and off-camera caster',async()=>{
  const scene=new T.Scene()
  const eye=new T.Frustum().setFromProjectionMatrix(new T.PerspectiveCamera(52,1.6,.01,16).projectionMatrix)
  const matrix=new T.Matrix4()
  for(const id of [20,21,22,290,291,292]) {
    const batch=new Colonies(await load(id),()=>{},{uEye:{},uFrame:{}},true)
    for(let i=0;i<5;i++) {
      batch.plant(vec(0,-.55,i%2?-3-i:7),.276*i,1,[i/8,.1,.93],.125,-i/8)
    }
    batch.shadowCopies.push({offset:vec(0,0,-4),yaw:0,size:1})
    assert.equal(batch.submit(scene,null,eye),5)
    for(const {obj,copies} of batch.parts) {
      assert(obj.userData.shadowBounds)
      assert.equal(obj.count,2*copies)
      for(const [j,index] of [1,3].entries()) {
        obj.getMatrixAt(j,matrix)
        assert.equal(matrix.elements[14],-3-index)
        assert.equal(obj.instanceColor.getX(j),index/8)
        assert.equal(obj.geometry.attributes.tierCut.getX(j),-index/8)
      }
      obj.onBeforeShadow(null,null,null,null,null,{})
      assert.equal(obj.count,6*copies)
      obj.onAfterShadow()
      assert.equal(obj.count,2*copies)
    }
    batch.dispose()
  }
})

test('a fan tip can swing across a clipping plane even when its resting branch is outside',()=>{
  const scene=new T.Scene(),root=new T.Group()
  const branch=new T.Mesh(new T.BoxGeometry(.016,1,.016))
  branch.geometry.translate(0,.5,0)
  branch.material.name='m56'
  root.add(branch)
  const batch=new Colonies(root,()=>{},{uEye:{},uFrame:{}},true)
  const view={planes:[new T.Plane(new T.Vector3(0,0,-1),0)]}
  batch.plant(vec(0,0,.25),0,1,[1,1,1])
  batch.plant(vec(0,0,.082),0,1,[1,1,1])
  batch.submit(scene,null,view)
  const {obj}=batch.parts[0]
  assert.equal(obj.count,1)
  assert.equal(obj.instanceMatrix.array[14],Math.fround(.082))
  assert.equal(obj.userData.casters,2)
  batch.dispose()
})
