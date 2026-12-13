import test from 'node:test'
import assert from 'node:assert/strict'
import { registerHooks } from 'node:module'
import { pathToFileURL } from 'node:url'
import { vec } from '../src/core/math.ts'
import { colony } from '../src/world/colonies.ts'
import { nameOf } from '../src/ui/names.ts'
import { aliases } from '../tools/libraries.mjs'
import { load,T } from '../tools/skins.mjs'

const hooks=registerHooks({
  resolve(key,context,next) {
    if(Object.hasOwn(aliases,key))
      return {url:pathToFileURL(aliases[key]).href,shortCircuit:true}
    return next(key,context)
  },
})
const { Colonies }=await import('../src/render/colonies.mjs')
const { localSignature }=await import('../src/render/occlusion.mjs')
hooks.deregister()

test('the linked feeding states use one draw each, through resize and shadow copying',async()=>{
  const root=await load(290),scene=new T.Scene()
  let bytes=0
  const group=new Colonies(root,v=>bytes+=v,{uEye:{},uFrame:{}},true)
  assert.equal(group.parts.length,5)
  const scale=new T.Vector3(),q=new T.Quaternion(),p=new T.Vector3()
  const matrix=new T.Matrix4()
  for(let i=0;i<8;i++) group.plant(vec(i,0,0),.712*i,1+i*.05,[1,i/8,.76],0,-i/8)
  group.shadowCopies.push({offset:vec(0,0,-9),yaw:0,size:1})
  assert.equal(group.submit(scene,null),8)
  assert.equal(scene.children.length,5)
  let organs=0
  for(const {copies,obj,source,layout} of group.parts){
    assert(obj.customDepthMaterial)
    assert.equal(obj.count,copies*8)
    assert.equal(obj.userData.casters,copies*9)
    if(!layout) continue
    organs+=copies
    const {localSite:site,localTurn:turn,tierCut:cut}=obj.geometry.attributes
    assert.equal(obj.instanceMatrix.meshPerAttribute,copies)
    assert.equal(obj.instanceColor.meshPerAttribute,copies)
    assert.equal(cut.meshPerAttribute,copies)
    assert.equal(cut.getX(7),-.875)
    assert.equal(cut.getX(8),0)
    const linked=root.children.filter(o=>o.geometry===source.geometry)
    for(let i=0;i<copies;i++){
      const j=copies*7+i
      p.fromBufferAttribute(site,j)
      scale.setScalar(site.getW(j))
      q.fromBufferAttribute(turn,j)
      matrix.compose(p,q,scale)
      assert(matrix.elements.every((v,a)=>Math.abs(v-linked[i].matrixWorld.elements[a])<1e-6))
    }
  }
  assert.equal(organs,671)
  assert.equal(bytes,16*(80*5+32*organs))
  group.dispose()
  assert.equal(bytes,0)
  assert.equal(scene.children.length,0)
})

test('the colony bend starts at bed level in every packed tier',async()=>{
  for(const id of [290,291,292]){
    const root=await load(id)
    const p=new T.Vector3(),bounds=new T.Box3()
    root.updateMatrixWorld(true)
    let glowing=0,first=Infinity
    root.traverse(o=>{
      if(!o.isMesh) return
      const {color,position}=o.geometry.attributes
      assert.equal(color.itemSize,4)
      if(o.material.name==='m59') assert.equal(o.scale.y,1)
      for(let i=0;i<position.count;i++){
        p.fromBufferAttribute(position,i).applyMatrix4(o.matrixWorld)
        bounds.expandByPoint(p)
        if(color.getW(i)>.08){
          first=Math.min(first,p.y)
          glowing++
        }
      }
    })
    // The first pinnae clear the silt while the socket stays dark.
    assert(first>.046 && first<.071)
    assert(glowing>20)
    assert(bounds.min.y<-.17 && bounds.max.y>.926 && bounds.max.y<=1)
    assert(bounds.min.x<-.131 && bounds.max.x>.207)
  }
})

test('the distance to a feeding row governs detail, even above the foot',()=>{
  const stem={p:vec(731,-580,-603),model:'bells',size:1,yaw:.3,phase:.6,pitch:0,tone:.91}
  const request=(z:number)=>{
    let request=[],prints=0
    const r={canvas:{height:600},sy:.75,eye:vec(731,-579.18,-603+z),visible:()=>true,
      burrow(){ prints++ },assets:{budding(...a){request=a;return true}}}
    const drawn=colony(r,stem,1,z*z+.82**2)
    return {drawn,prints,id:request[0],cut:request[1],sway:request[6]}
  }
  assert.deepEqual(request(.81),{drawn:true,prints:1,id:290,cut:0,sway:true})
  for(const [z,id] of [[.9,290],[3.9,291]]){
    const pair=request(z)
    assert.equal(pair.id,id)
    assert(pair.cut>0 && pair.cut<1)
  }
  assert.deepEqual(request(7),{drawn:true,prints:0,id:292,cut:0,sway:true})
  assert(!request(39).drawn)
  assert.equal(nameOf(stem.model,{language:'ja'}),'ホタルウミエラ')
  assert.equal(nameOf(stem.model,{language:'en'}),'Lantern sea pen')
})

test('only a colony within the light can invalidate its depth and all feeding copies remain together',async()=>{
  const scene=new T.Scene()
  const spot=new T.SpotLight(0xffffff,1,7.27,1.17)
  spot.position.set(0,2,1)
  spot.target.position.set(0,.7,-3)
  spot.updateMatrixWorld()
  spot.target.updateMatrixWorld()
  spot.shadow.updateMatrices(spot)
  for(const id of [290,291,292]){
    const root=await load(id)
    const batch=new Colonies(root,()=>{},{uEye:{},uFrame:{}},true)
    function check(inside:number) {
      scene.clear()
      batch.begin()
      for(let i=0;i<6;i++) batch.plant(vec(i===inside?0:27+i,0,-2),.654*i,1.73,[1,1,1])
      batch.submit(scene)
      const key=localSignature(scene,spot,new T.Vector3())
      for(const {obj,copies} of batch.parts){
        assert.equal(obj.userData.casters,(inside+1)*copies)
        assert.equal(obj.castShadow,inside!==-1)
        assert.equal(obj.count,6*copies)
      }
      return key
    }
    const first=check(-1)
    assert(first)
    for(const inside of [5,0,2]) assert.equal(check(inside),null)
    assert.equal(check(-1),first)
    batch.dispose()
  }
  spot.shadow.dispose()
})

test('a deflected tip just entering a narrow cone keeps the depth live',()=>{
  const root=new T.Group(),scene=new T.Scene(),eye=new T.Vector3()
  const mesh=new T.Mesh(new T.BoxGeometry(.02,.998,.02))
  mesh.geometry.translate(0,.5,0)
  mesh.material.name='m59'
  root.add(mesh)
  const batch=new Colonies(root,()=>{},{uEye:{},uFrame:{}},true)
  const lamp=new T.SpotLight(0xffffff,1,4,.083)
  lamp.target.position.set(0,0,-3)
  lamp.updateMatrixWorld()
  lamp.target.updateMatrixWorld()
  lamp.shadow.updateMatrices(lamp)
  batch.plant(vec(.281,-.986,-2),0,1,[1,1,1])
  batch.submit(scene)
  assert.equal(localSignature(scene,lamp,eye),null)
  assert.equal(batch.parts[0].obj.userData.casters,1)
  batch.dispose()
  lamp.shadow.dispose()
})
