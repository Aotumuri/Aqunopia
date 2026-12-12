import { test } from 'node:test'
import { registerHooks } from 'node:module'
import { pathToFileURL } from 'node:url'
import { readFile } from 'node:fs/promises'
import assert from 'node:assert/strict'
import { aliases } from '../tools/libraries.mjs'
import { validateGlb } from '../tools/assets.mjs'

const hooks=registerHooks({
  resolve(key,context,next) {
    if(Object.hasOwn(aliases,key))
      return {url:pathToFileURL(aliases[key]).href,shortCircuit:true}
    return next(key,context)
  },
})
const T=await import('three')
const { GLTFLoader }=await import('loader')
const { MeshoptDecoder }=await import('meshopt')
const { swimmer }=await import('../src/render/skeleton.mjs')
hooks.deregister()

// Exercise the shipped mesh, vertex attributes and bind matrices. Leave the
// embedded bitmap decoding to the WebGL browser passes.
async function load(id:number) {
  const data=await readFile(new URL('../assets/'+id+'.glb',import.meta.url))
  const raw=validateGlb(data)
  const gltf=JSON.parse(raw)
  delete gltf.images
  delete gltf.textures
  for(const mat of gltf.materials) {
    delete mat.normalTexture
    delete mat.pbrMetallicRoughness?.baseColorTexture
  }
  data.write(JSON.stringify(gltf).padEnd(raw.length),20)
  const loader=new GLTFLoader().setMeshoptDecoder(MeshoptDecoder)
  const {scene}=await loader.parseAsync(Uint8Array.from(data).buffer,'')
  return scene
}

function meshes(obj) {
  const parts=[]
  obj.traverse(o=>{if(o.isSkinnedMesh) parts.push(o)})
  return parts
}

function point(obj,x:number) {
  obj.updateMatrixWorld(true)
  const m=meshes(obj)[0]
  const pos=m.geometry.getAttribute('position')
  let k=0
  for(let i=0;i<pos.count;i++)
    if(Math.abs(pos.getX(i)-x)<Math.abs(pos.getX(k)-x)) k=i
  return m.getVertexPosition(k,new T.Vector3())
}

for(const id of [100,101,102]) test('skinned groups share one pose only inside swimmer '+id,async()=>{
  const root=await load(id)
  let bytes=0
  const make=()=>swimmer(root,id,n=>{bytes+=n})
  const a=make(),b=make()
  const skin=meshes(a.obj)[0].skeleton
  assert.equal(meshes(a.obj).length,4)
  assert(meshes(a.obj).every(m=>m.skeleton===skin && !m.frustumCulled))
  assert(meshes(b.obj).every(m=>m.skeleton!==skin))
  assert.equal(bytes,2*skin.boneTexture.image.data.byteLength)
  const rest=point(b.obj,-.32)
  const motion={beat:3.1,effort:.88,bank:.22,breath:.31}
  const pose=beat=>a.pose({x:8,y:3,z:1},.11,.21,.34,{...motion,beat})
  pose(0)
  const start=point(a.obj,-.32)
  pose(Math.PI)
  const end=point(a.obj,-.32)
  assert(start.distanceTo(end)>.02)
  assert(point(b.obj,-.32).distanceTo(rest)<1e-6)
  assert(point(a.obj,.43).distanceTo(point(root,.43))<1e-5)
  pose(0)
  assert(point(a.obj,-.32).distanceTo(start)<1e-6)
  a.dispose()
  assert(!skin.boneTexture)
  b.dispose()
  assert.equal(bytes,0)
})
