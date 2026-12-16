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

test('all fan mouths sit on their own decimated and quantized host surface',async()=>{
  for(const id of [20,21]){
    const root=await load(id)
    root.updateMatrixWorld(true)
    const matrix=new T.Matrix4(),p=new T.Vector3()
    const main=root.children.find(o=>o.material.name!=='m71')
    assert.deepEqual(main.scale.toArray(),[1.25,1.25,1.25])
    const sites=attachments()
    for(const obj of root.children){
      if(obj===main) continue
      assert(obj.isInstancedMesh && obj.material.name==='m71')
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
