// Offline packing for original Blender meshes. Keep the native scale
// in metres and transform the texture coordinates back in glTF, before any
// material evaluation. Unsupported layouts are rejected at production time.
import assert from 'node:assert/strict'
import { mkdir, readFile, writeFile } from 'node:fs/promises'
import { dirname } from 'node:path'
import { fileURLToPath } from 'node:url'
import { attachSites, instancing } from './placements.mjs'
import { weldRigid } from './weld.mjs'
import { hinges } from './hinges.mjs'
import { refilter } from './refilter.mjs'
import { cleanPng } from '../tools/png.mjs'
import { verifyLibraries } from '../tools/libraries.mjs'

const meshopt='EXT_meshopt_compression'
const quant='KHR_mesh_quantization'
const transform='KHR_texture_transform'
const align=x=>Math.ceil(x/4)*4

function open(data) {
  assert.equal(data.toString('ascii',0,4),'glTF')
  assert.equal(data.readUInt32LE(8),data.length)
  const end=20+data.readUInt32LE(12)
  const g=JSON.parse(data.toString('utf8',20,end))
  assert(!g.extensionsRequired && !g.animations && g.buffers.length===1)
  const bin=data.subarray(end+8)
  const view=i=>{
    const v=g.bufferViews[i], start=v.byteOffset??0
    assert(v.buffer===0 && !v.byteStride && !v.extensions)
    return bin.subarray(start,start+v.byteLength)
  }
  function array(index,Type) {
    const a=g.accessors[index]
    assert(!a.sparse && !a.byteOffset)
    const b=view(a.bufferView)
    return new Type(b.buffer,b.byteOffset,b.length/Type.BYTES_PER_ELEMENT)
  }
  return {g,view,array}
}

function writer(g,codec,compact) {
  let decoded=0,offset=0
  const data=[],views=[]
  function append(bytes) {
    const span={buffer:0,byteOffset:offset,byteLength:bytes.byteLength}
    data.push(bytes,Buffer.alloc(align(bytes.byteLength)-bytes.byteLength))
    offset+=align(bytes.byteLength)
    return span
  }
  function encode(id,values,stride,mode) {
    const a=g.accessors[id],count=a.count
    assert.equal(count*stride,values.byteLength)
    const bytes=new Uint8Array(values.buffer,values.byteOffset,values.byteLength)
    const compressed=codec.encodeGltfBuffer(bytes,count,stride,mode)
    const v={buffer:1,byteOffset:decoded,byteLength:values.byteLength,
      target:mode==='ATTRIBUTES'?34962:34963,
      extensions:{[meshopt]:{...append(compressed),byteStride:stride,count,mode}}}
    if(mode==='ATTRIBUTES') v.byteStride=stride
    decoded+=align(values.byteLength)
    a.bufferView=views.push(v)-1
  }
  function finish(view) {
    for(const img of g.images??[]) {
      assert.equal(img.mimeType,'image/png')
      const png=cleanPng(view(img.bufferView))
      img.bufferView=views.push(append(compact?refilter(png):png))-1
    }
    g.bufferViews=views
    g.buffers=[{byteLength:offset},{byteLength:decoded,extensions:{[meshopt]:{fallback:true}}}]
    g.extensionsRequired=[meshopt,quant]
    if(g.meshes.some(m=>m.primitives.some(p=>p.attributes.TEXCOORD_0!==undefined)))
      g.extensionsRequired.push(transform)
    if(g.nodes.some(n=>n.extensions?.[instancing])) g.extensionsRequired.push(instancing)
    g.extensionsUsed=[...new Set([...(g.extensionsUsed??[]),...g.extensionsRequired])]
    const json=Buffer.from(JSON.stringify(g))
    const length=align(json.length)
    const start=Buffer.alloc(28+length,32)
    start.write('glTF')
    start.writeUInt32LE(2,4)
    start.writeUInt32LE(start.length+offset,8)
    start.writeUInt32LE(length,12)
    start.write('JSON',16)
    json.copy(start,20)
    start.writeUInt32LE(offset,20+length)
    start.writeUInt32LE(0x004e4942,24+length)
    return {bytes:Buffer.concat([start,...data]),decoded}
  }
  function bind(index,bytes) {
    const a=g.accessors[index]
    assert(a.type==='MAT4' && a.componentType===5126 && a.count*64===bytes.length)
    a.bufferView=views.push(append(bytes))-1
  }
  return {encode,finish,bind}
}

function applyScale(g,scale,uv) {
  for(const node of g.nodes) {
    if(node.mesh===undefined) continue
    assert(!node.children && !node.matrix)
    if(node.skin!==undefined) { assert.equal(scale,1);continue }
    node.scale=(node.scale??[1,1,1]).map(v=>v*scale)
  }
  for(const m of g.materials) {
    for(const source of [m,m.pbrMetallicRoughness??{}]) {
      for(const [slot,map] of Object.entries(source)) {
        if(!slot.endsWith('Texture')) continue
        assert(!map.extensions && !map.texCoord)
        map.extensions={[transform]:{scale:[uv,uv]}}
      }
    }
  }
}

function factors(source,primitives) {
  function limit(key) {
    let extent=0
    for(const {attributes:a} of primitives) {
      if(key==='TEXCOORD_0' && a[key]===undefined) continue
      for(const x of source.array(a[key],Float32Array)) extent=Math.max(extent,Math.abs(x))
    }
    assert(Number.isFinite(extent) && extent>0)
    return Math.ceil(extent*4)/4
  }
  let textured=false
  for(const p of primitives) {
    if(p.attributes.TEXCOORD_0!==undefined) { textured=true;continue }
    const m=source.g.materials[p.material]
    const slots=[...Object.keys(m),...Object.keys(m.pbrMetallicRoughness??{})]
    assert(!slots.some(s=>s.endsWith('Texture')),'Textures require a coordinate set')
  }
  if(!textured) assert(!source.g.textures?.length,'Textures require a coordinate set')
  return [source.g.skins?1:limit('POSITION'),textured?limit('TEXCOORD_0'):1]
}

function color(source,id,remap,encode) {
  const a=source.g.accessors[id]
  assert(a.type==='VEC4' && a.normalized && a.componentType===5123)
  const raw=source.array(id,Uint16Array)
  assert.equal(raw.length,a.count*4)
  const output=new Uint8Array(raw.length)
  let error=0
  for(let i=0;i<a.count;i++) for(let j=0;j<4;j++) {
    const old=raw[4*i+j]/65535, v=Math.round(old*255)
    output[4*remap[i]+j]=v
    error=Math.max(error,Math.abs(old-v/255))
  }
  a.componentType=5121
  encode(id,output,4,'ATTRIBUTES')
  return error
}

// Keep rest positions in the same metric space as the inverse bind matrices.
// Renormalize quantized weights by distributing residuals to the largest term.
function influence(source,id,key,remap,encode) {
  const a=source.g.accessors[id],position=key==='POSITION',joints=key==='JOINTS_0'
  const n=position?3:4
  assert(a.componentType===(joints?5121:5126) && a.type==='VEC'+n)
  const input=source.array(id,joints?Uint8Array:Float32Array)
  const out=position?new Float32Array(input.length):new Uint8Array(input.length)
  let error=0
  for(let i=0;i<a.count;i++){
    const first=remap[i]*n
    let sum=0,at=0
    for(let k=0;k<n;k++){
      const x=input[i*n+k]
      assert(Number.isFinite(x))
      if(position || joints) out[first+k]=x
      else {
        assert(x>=0 && x<=1)
        out[first+k]=Math.round(x*255)
        sum+=out[first+k]
        if(x>input[i*n+at]) at=k
      }
    }
    if(position || joints) continue
    assert(Math.abs(255-sum)<=2)
    out[first+at]+=255-sum
    for(let k=0;k<4;k++) error=Math.max(error,Math.abs(input[i*n+k]-out[first+k]/255))
  }
  if(!position && !joints) {
    a.componentType=5121
    a.normalized=true
  }
  encode(id,out,n*out.BYTES_PER_ELEMENT,'ATTRIBUTES')
  return error
}

// Blender exports point attributes on every primitive of an object.
// Keep the cover-loss mask only on materials that consume it. Adjacent
// materials may share nonzero samples along their boundary.
function localizeLoss(g,primitives) {
  const consumes=p=>g.materials[p.material].name==='m70'
  for(const p of primitives) if(consumes(p))
    assert(p.attributes._LOSS!==undefined,'Missing cover-loss attribute')
  if(!primitives.some(p=>p.attributes._LOSS!==undefined)) return
  assert(!g.skins && primitives.every(p=>!p.targets))
  const unused=new Set(),used=new Set()
  for(const p of primitives) {
    if(!consumes(p) && p.attributes._LOSS!==undefined) {
      unused.add(p.attributes._LOSS)
      delete p.attributes._LOSS
    }
    used.add(p.indices)
    for(const id of Object.values(p.attributes)) used.add(id)
  }
  const slots=new Map()
  g.accessors=g.accessors.filter((_,i)=>{
    if(unused.has(i) && !used.has(i)) return false
    slots.set(i,slots.size)
    return true
  })
  for(const p of primitives) {
    p.indices=slots.get(p.indices)
    for(const key in p.attributes) p.attributes[key]=slots.get(p.attributes[key])
  }
}

function attribute(source,id,key,scale,uv,remap,encode) {
  const a=source.g.accessors[id]
  if(source.g.skins && ['JOINTS_0','WEIGHTS_0','POSITION'].includes(key))
    return influence(source,id,key,remap,encode)
  if(key==='COLOR_0') return color(source,id,remap,encode)
  assert.equal(a.componentType,5126)
  const [width,components,range,span]={
    POSITION:[3,4,32767,scale],TEXCOORD_0:[2,2,32767,uv],
    NORMAL:[3,4,127,1],TANGENT:[4,4,127,1],_LOSS:[1,4,127,1],
  }[key]
  const raw=source.array(id,Float32Array)
  assert.equal(raw.length,a.count*width)
  if(key==='_LOSS') assert(a.type==='SCALAR' && raw.every(x=>x>=0 && x<=1))
  const output=range>127 ? new Int16Array(a.count*components) : new Int8Array(a.count*components)
  const min=Array(width).fill(range),max=Array(width).fill(-range)
  let error=0
  for(let i=0;i<a.count;i++) {
    let delta=0
    for(let j=0;j<width;j++) {
      const old=raw[i*width+j],v=Math.round(old*range/span)
      assert(Number.isInteger(v) && Math.abs(v)<=range)
      output[remap[i]*components+j]=v
      min[j]=Math.min(min[j],v)
      max[j]=Math.max(max[j],v)
      delta+=(old-v/range*span)**2
    }
    error=Math.max(error,delta)
  }
  if(a.min) a.min=min
  if(a.max) a.max=max
  a.normalized=true
  a.componentType=range>127?5122:5120
  encode(id,output,components*output.BYTES_PER_ELEMENT,'ATTRIBUTES')
  return Math.sqrt(error)
}

export function pack(data,compact=false,sites) {
  return produce(data,{compact,sites})
}

export function packRigid(data) {
  return produce(data,{weld:true})
}

async function produce(data,{compact,sites,weld}) {
  verifyLibraries()
  const { MeshoptEncoder:codec }=await import('../vendor/meshopt_encoder.module.js')
  await codec.ready
  const source=open(data),{g}=source
  const primitives=g.meshes.flatMap(m=>m.primitives)
  localizeLoss(g,primitives)
  const [scale,uv]=factors(source,primitives)
  const sink=writer(g,codec,compact)
  const streams=new Map()
  if(weld) assert(!g.skins && sites===undefined,'Expected rigid geometry')
  const encode=weld?(id,values,stride,mode)=>streams.set(id,{values,stride,mode}):sink.encode
  const errors={},seen=new Set(),draws=new Map()
  for(const p of primitives) {
    assert(!p.targets && (p.mode??4)===4)
    const a=g.accessors[p.indices]
    assert([5123,5125].includes(a.componentType))
    const Type=a.componentType===5123 ? Uint16Array : Uint32Array
    // Blender may share index data across different mirrored parts. Apply
    // exactly the same remap to every vertex stream that references it.
    if(!draws.has(p.indices)) {
      const faces=source.array(p.indices,Type)
      const indices=Uint32Array.from(faces)
      draws.set(p.indices,[...codec.reorderMesh(indices,true,true),faces])
      encode(p.indices,Type.from(indices),Type.BYTES_PER_ELEMENT,'TRIANGLES')
      seen.add(p.indices)
    }
    const [remap,count,faces]=draws.get(p.indices)
    const pins=hinges(source,p,faces,remap,scale,uv)
    for(const [key,id] of Object.entries(p.attributes)) {
      assert(!seen.has(id) && g.accessors[id].count===count)
      seen.add(id)
      const delta=attribute(source,id,key,scale,uv,remap,encode)
      errors[key]=Math.max(delta,errors[key]??0)
    }
    for(const [name,stream] of Object.entries(pins??{})) {
      const id=p.attributes[name]=g.accessors.length
      g.accessors.push({componentType:5122,count,type:'VEC4',normalized:true})
      encode(id,stream,8,'ATTRIBUTES')
      seen.add(id)
    }
  }
  const remaps=weld?weldRigid(primitives,g.accessors,streams,sink.encode):undefined
  for(const skin of g.skins??[]) {
    const id=skin.inverseBindMatrices
    assert.equal(g.accessors[id].count,skin.joints.length)
    if(seen.has(id)) continue
    sink.bind(id,source.view(g.accessors[id].bufferView))
    seen.add(id)
  }
  assert.equal(seen.size,g.accessors.length)
  applyScale(g,scale,uv)
  if(sites!==undefined) attachSites(g,sites,scale,sink.encode)
  for(const node of g.nodes){
    if(g.meshes[node.mesh]?.primitives.some(p=>['m71','m76'].includes(g.materials[p.material].name)))
      assert(node.extensions?.[instancing],'Missing placement data for crown template')
  }
  return {...sink.finish(source.view),errors,...(weld?{remaps}:{})}
}

if(process.argv[1]===fileURLToPath(import.meta.url)) {
  const [, ,input,output,...options]=process.argv
  const compact=options[0]==='--refilter'
  if(compact) options.shift()
  assert(!options.length || (options.length===2 && options[0]==='--sites'))
  assert(input && output && input!==output)
  const t=performance.now()
  const sites=options.length?JSON.parse(await readFile(options[1],'utf8')):undefined
  const {bytes,decoded,errors}=await pack(await readFile(input),compact,sites)
  await mkdir(dirname(output),{recursive:true})
  await writeFile(output,bytes)
  console.log({bytes:bytes.length,decoded,errors,ms:Math.round(performance.now()-t)})
}
