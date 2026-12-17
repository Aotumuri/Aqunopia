import { registerHooks } from 'node:module'
import { pathToFileURL } from 'node:url'
import { readFile } from 'node:fs/promises'
import { aliases } from './libraries.mjs'
import { validateGlb } from './assets.mjs'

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
const { young }=await import('../src/render/young.mjs')
const { MeshPack }=await import('../src/render/mesh-pack.mjs')
const { CrustPack }=await import('../src/render/crust-pack.mjs')
hooks.deregister()

// Exercise the shipped mesh, vertex attributes and bind matrices. Leave the
// embedded bitmap decoding to the WebGL browser passes.
export async function load(id) {
  const data=await readFile(new URL('../assets/'+id+'.glb',import.meta.url))
  return geometry(data)
}

export async function geometry(input) {
  const data=Buffer.from(input)
  const raw=validateGlb(data)
  const gltf=JSON.parse(raw)
  delete gltf.images
  delete gltf.textures
  for(const mat of gltf.materials) {
    delete mat.emissiveTexture
    delete mat.normalTexture
    delete mat.pbrMetallicRoughness?.baseColorTexture
    delete mat.pbrMetallicRoughness?.metallicRoughnessTexture
  }
  data.write(JSON.stringify(gltf).padEnd(raw.length),20)
  const loader=new GLTFLoader().setMeshoptDecoder(MeshoptDecoder)
  const {scene}=await loader.parseAsync(Uint8Array.from(data).buffer,'')
  return scene
}

export function meshes(obj) {
  const parts=[]
  obj.traverse(o=>{if(o.isSkinnedMesh) parts.push(o)})
  return parts
}


export { T,swimmer,young,MeshPack,CrustPack }
