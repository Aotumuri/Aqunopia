import { cleanPng } from './png.mjs'
import assert from 'node:assert/strict'
import { createHash } from 'node:crypto'
import { lstat, readFile, realpath } from 'node:fs/promises'
import { fileURLToPath } from 'node:url'

import { readFileSync } from 'node:fs'
import { registry } from './registry.mjs'

const manifest=new URL('../assets/manifest.json',import.meta.url)
const approved=Array.from(registry(readFileSync(manifest,'utf8')),([id,sha256])=>({
  id,sha256,source:new URL(id+'.glb',manifest),
}))
const extensions=new Set([
  'EXT_meshopt_compression','KHR_mesh_quantization','KHR_texture_transform',
  'KHR_materials_emissive_strength','KHR_materials_ior','KHR_materials_specular',
])

// A production model is self-contained. Names identify resources and joints
// only. Check parsed keys, including escaped characters, before packaging.
export function validateGlb(data) {
  const b=Buffer.isBuffer(data)?data:Buffer.from(data)
  assert(b.length>=28 && b.toString('ascii',0,4)==='glTF' && b.readUInt32LE(4)===2 &&
    b.readUInt32LE(8)===b.length && b.toString('ascii',16,20)==='JSON','Invalid GLB')
  const end=20+b.readUInt32LE(12)
  assert(end%4===0 && end+8<=b.length && end+8+b.readUInt32LE(end)===b.length &&
    b.readUInt32LE(end+4)===0x004e4942,'Invalid GLB payload')
  const json=new TextDecoder('utf-8',{fatal:true}).decode(b.subarray(20,end))
  const g=JSON.parse(json,(key,value)=>{
    assert(!['uri','extras','copyright','__proto__','constructor','prototype'].includes(key),'Unexpected GLB metadata')
    if(key==='extensions') assert(Object.keys(value).every(k=>extensions.has(k)),'Unapproved extension')
    if(key==='name') assert(/^(?:Scene|[a-z][0-9]{1,5})$/.test(value),'Unapproved model label')
    return value
  })
  assert(g.asset?.version==='2.0' && (!g.asset.generator ||
    /^Khronos glTF Blender I\/O v[0-9.]+$/.test(g.asset.generator)),'Unexpected generator')
  assert(g.meshes?.length && g.nodes?.length && !g.cameras && !g.lights,'Incomplete model')
  assert(g.buffers?.[0]?.byteLength>0 && Math.ceil(g.buffers[0].byteLength/4)*4===b.length-end-8,
    'Invalid GLB size')
  for(const label of [...g.extensionsRequired??[],...g.extensionsUsed??[]]) assert(extensions.has(label))
  for(const image of g.images??[]) {
    const v=g.bufferViews[image.bufferView]
    assert(v?.buffer===0 && image.mimeType==='image/png' && v.byteLength>0 &&
      (v.byteOffset??0)+v.byteLength<=g.buffers[0].byteLength,'Expected an embedded PNG')
    const start=end+8+(v.byteOffset??0)
    cleanPng(b.subarray(start,start+v.byteLength),true)
  }
  return json
}

export const prefix='document.currentScript.data="'
export const suffix='"\n'

export function unwrap(script) {
  assert(script.startsWith(prefix) && script.endsWith(suffix),'Invalid model envelope')
  const encoded=script.slice(prefix.length,-suffix.length)
  const bytes=Buffer.from(encoded,'base64')
  assert(bytes.toString('base64')===encoded,'Invalid model encoding')
  return bytes
}

// file:// cannot fetch arbitrary siblings. Only offline previews need an
// external classic-script envelope. Hosted editions use directly fetched GLB.
export async function resources({additional=[],web=false}={}) {
  const files={},urls={}
  for(const {id,source,sha256} of [...approved,...additional]) {
    assert(Number.isSafeInteger(id) && id>0 && !Object.hasOwn(urls,id),'Duplicate asset')
    const path=fileURLToPath(source)
    const stat=await lstat(path)
    assert(stat.isFile() && stat.nlink===1 && await realpath(path)===path,'Linked asset')
    const data=await readFile(path)
    assert.equal(createHash('sha256').update(data).digest('hex'),sha256,'Asset has changed')
    validateGlb(data)
    const name='assets/'+id+(web?'.glb':'.js')
    files[name]=web?data:prefix+data.toString('base64')+suffix
    urls[id]=name+'?'+sha256.slice(0,16)
  }
  return {files,urls}
}
