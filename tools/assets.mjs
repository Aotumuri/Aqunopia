import { cortex, sharedFamilies } from './tissue.mjs'
import { cleanPng } from './png.mjs'
import assert from 'node:assert/strict'
import { separateMaps, digest } from './shared.mjs'
import { bedOutline, frondOutline, bundleOutlines } from './frond-outline.mjs'
import { lstat, readFile, realpath } from 'node:fs/promises'
import { fileURLToPath } from 'node:url'

import { readFileSync } from 'node:fs'
import { registry } from './registry.mjs'

const manifest=new URL('../assets/manifest.json',import.meta.url)
const approved=Array.from(registry(readFileSync(manifest,'utf8')),([id,sha256])=>({
  id,sha256,share:sharedFamilies.has(Math.floor(id/10)),source:new URL(id+'.glb',manifest),
}))
const coast=JSON.parse(readFileSync(new URL('coast.json',manifest),'utf8'))
assert(Array.isArray(coast) && coast.length===10 && coast.every(v=>/^[a-f0-9]{64}$/.test(v)))
const instances='EXT_mesh_gpu_instancing'
const extensions=new Set([
  instances,
  'EXT_meshopt_compression','KHR_mesh_quantization','KHR_texture_transform',
  'KHR_materials_emissive_strength','KHR_materials_ior','KHR_materials_specular',
])

// Only the closed numeric placement format written by the studio is
// permitted. Extension-defined custom attributes have no runtime use.
function validateInstances(g,total) {
  const nodes=g.nodes.filter(n=>n.extensions?.[instances])
  assert.equal(nodes.length,total,'Unexpected instance data')
  for(const labels of [g.extensionsRequired,g.extensionsUsed])
    assert.equal(!!labels?.includes(instances),!!total,'Invalid instance declaration')
  for(const n of nodes) {
    const ext=n.extensions[instances]
    assert(Object.keys(ext).length===1 && Object.hasOwn(ext,'attributes'))
    assert(Number.isInteger(n.mesh) && g.meshes[n.mesh]?.primitives.length===1 &&
      !n.children && !n.matrix && !n.translation && !n.rotation && n.skin===undefined)
    assert(n.scale?.length===3 && n.scale[0]>0 && n.scale.every(v=>v===n.scale[0] && Number.isFinite(v)))
    const keys=Object.keys(ext.attributes).sort()
    assert.deepEqual(keys,['ROTATION','SCALE','TRANSLATION'])
    let count
    for(const key of keys) {
      const id=ext.attributes[key]
      assert(Number.isInteger(id))
      const a=g.accessors[id],turn=key==='ROTATION'
      assert(a && !a.sparse && !a.byteOffset && a.type===(turn?'VEC4':'VEC3'))
      assert(a.componentType===(turn?5122:5126) && !!a.normalized===turn)
      assert(Number.isSafeInteger(a.count) && a.count>0)
      count??=a.count
      const view=g.bufferViews[a.bufferView],compressed=view.extensions?.EXT_meshopt_compression
      assert(a.count===count && view.byteStride===(turn?8:12) && view.byteLength===view.byteStride*count)
      assert(compressed?.mode==='ATTRIBUTES' && compressed.byteStride===view.byteStride &&
        compressed.count===count && compressed.buffer===0 && compressed.byteLength>0 &&
        compressed.byteOffset>=0 && compressed.byteOffset+compressed.byteLength<=g.buffers[0].byteLength)
    }
  }
}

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
  let placements=0
  const g=JSON.parse(json,(key,value)=>{
    if(key===instances) placements++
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
  validateInstances(g,placements)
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

// Accept a single baseline scan with no comments, profiles, thumbnails,
// alternative streams or trailing payloads. Always pin the reviewed bytes.
export function checkSurface(b) {
  assert(b.length>20 && b.readUInt32BE(0)===0xffd8ffe0 && b.readUInt16BE(4)===16 &&
    b.toString('hex',6,11)==='4a46494600' && b.readUInt16BE(18)===0,'Expected plain JFIF')
  let i=20,frame=false
  while(i+4<b.length) {
    const marker=b.readUInt16BE(i),size=b.readUInt16BE(i+2)
    assert(size>=2 && i+2+size<b.length,'Truncated surface')
    if(marker===0xffc0) {
      assert(!frame && size>=11 && b[i+4]===8 && b.readUInt16BE(i+5)===1024 &&
        b.readUInt16BE(i+7)===1024 && [1,3].includes(b[i+9]) && size===8+3*b[i+9],
        'Unexpected surface format')
      frame=true
    } else if(marker===0xffda) {
      assert(frame && [8,12].includes(size),'Invalid scan')
      i+=2+size
      // Entropy-coded 0xff bytes are escaped. No restart markers are used.
      while((i=b.indexOf(0xff,i))!==-1 && b[i+1]===0) i+=2
      assert(i===b.length-2 && b[i+1]===0xd9,'Unexpected surface data')
      return
    } else assert(marker===0xffdb || marker===0xffc4,'Unexpected surface metadata')
    i+=2+size
  }
  assert.fail('Missing scan')
}

async function checked({source,sha256}) {
  const path=fileURLToPath(source)
  const stat=await lstat(path)
  assert(stat.isFile() && stat.nlink===1 && await realpath(path)===path,'Linked asset')
  const data=await readFile(path)
  assert.equal(digest(data),sha256,'Asset has changed')
  return data
}

// file:// cannot fetch arbitrary siblings. Only offline previews need an
// external classic-script envelope. Hosted editions fetch the originals.
export async function resources({additional=[],images=[],maps=[],web=false}={}) {
  const files={},urls={},outlines={},store=new Map()
  const sources=[...maps,...cortex]
  const crust={},scales={}
  function include(base,extension,data) {
    const name='assets/'+base+(web?extension:'.js')
    assert(!Object.hasOwn(files,name),'Duplicate asset')
    files[name]=web?data:prefix+data.toString('base64')+suffix
    return name+'?'+digest(data).slice(0,16)
  }
  for(const asset of [...approved,...additional]) {
    const {id}=asset
    assert(Number.isSafeInteger(id) && id>0 && !Object.hasOwn(urls,id) && !Object.hasOwn(crust,id),'Duplicate asset')
    let data=await checked(asset)
    validateGlb(data)
    // All three levels of a coating share one instanced shader.
    // Keep one compressed copy without per-model container headers.
    if(id>=4170 && id<=4202 && id%10<3) {
      const {scale,parts}=bedOutline(data)
      scales[id]=scale
      crust[id]=parts
      continue
    }
    const shape=frondOutline(id,data)
    if(shape) outlines[id-2]=shape
    if(asset.share) {
      const {compact,slots}=separateMaps(data,sources,store)
      validateGlb(compact)
      urls.bindings??={}
      urls.bindings[id]=slots
      data=compact
    }
    urls[id]=include(id,'.glb',data)
  }
  if(sources.length) {
    assert.equal(store.size,sources.length,'Unused shared map')
    urls.images=sources.map((map,i)=>{
      const png=store.get(i)
      assert.equal(digest(png),map.sha256,'Shared image mismatch')
      const name=i<maps.length?'s'+i:'c'+(i-maps.length)
      return include(name,'.png',png)
    })
  }
  // The first uncombined normal and roughness pairs stay available as
  // authoring references. Neither edition loads them.
  const rocks=await Promise.all([0,8,3,9,6,7].map(async i=>{
    const sha256=coast[i]
    const data=await checked({sha256,source:new URL('r'+i+'.jpg',manifest)})
    checkSurface(data)
    return include('r'+i,'.jpg',data)
  }))
  urls.coast=rocks.slice(0,2)
  urls.sediment=rocks.slice(2,4)
  urls.shore=rocks.slice(4)
  const field=await checked({source:new URL('f0.jpg',manifest),
    sha256:'f97bd4a0b94436e0cdd3675b320695f6f6cfbe2b1eadba6d9f4204a2adad430e'})
  checkSurface(field)
  urls.platelets=[include('f0','.jpg',field)]
  if(images.length) {
    assert(images.length===3 || images.length===6,'Expected complete color, normal and roughness sets')
    const packed=await Promise.all(images.map(async(asset,i)=>{
      const data=await checked(asset)
      checkSurface(data)
      return include('t'+i,'.jpg',data)
    }))
    urls.surfaces=packed.slice(0,3)
    if(packed.length>3) urls.minerals=packed.slice(3)
  }
  const {layout,content}=bundleOutlines(outlines)
  urls.outlines={layout,url:include('k0','.bin',content)}
  assert.equal(Object.keys(crust).length,12,'Incomplete reef geometry')
  const beds=bundleOutlines(crust)
  urls.crust={layout:beds.layout,scales,url:include('k1','.bin',beds.content)}
  return {files,urls}
}
