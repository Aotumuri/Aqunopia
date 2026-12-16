import { strict as assert } from 'node:assert'
import { test } from 'node:test'
import { validateGlb } from '../tools/assets.mjs'
import { pack, packRigid } from '../art/pack.mjs'
import { MeshoptDecoder } from '../vendor/meshopt_decoder.module.js'

// A complete little indexed quad with signed UV, outside the unit square.
function fixture(mirrored=false) {
  const p=new Float32Array([-2.726,0,.002,2.65,0,0,2.65,2,0,-2.726,2,.002])
  const uv=new Float32Array([-.1,0,3,0,3,2.5,-.1,2.5])
  const n=new Float32Array([0,0,1,0,0,1,0,0,1,0,0,1])
  const t=new Float32Array([1,0,0,1,1,0,0,1,1,0,0,1,1,0,0,1])
  const ids=new Uint16Array([0,1,2,0,2,3])
  const data=[p,n,uv,t,ids]
  let size=0
  const views=data.map(a=>{
    const v={buffer:0,byteOffset:size,byteLength:a.byteLength}
    size+=a.byteLength
    return v
  })
  const meta={
    asset:{version:'2.0'},buffers:[{byteLength:size}],bufferViews:views,nodes:[{mesh:0,name:'g01'}],
    meshes:[{primitives:[{attributes:{POSITION:0,NORMAL:1,TEXCOORD_0:2,TANGENT:3},indices:4,material:0}]}],
    materials:[{normalTexture:{index:0}}],
    accessors:data.map((a,i)=>({bufferView:i,componentType:i===4?5123:5126,
      count:i===4?a.length:4,type:['VEC3','VEC3','VEC2','VEC4','SCALAR'][i]})),
  }
  if(mirrored) {
    meta.accessors.push(...meta.accessors.slice(0,4))
    meta.meshes.push({primitives:[{attributes:{POSITION:5,NORMAL:6,TEXCOORD_0:7,TANGENT:8},indices:4,material:0}]})
    meta.nodes.push({mesh:1})
  }
  const json=Buffer.from(JSON.stringify(meta))
  const header=Buffer.alloc(28+Math.ceil(json.length/4)*4,32)
  header.write('glTF')
  header.writeUInt32LE(2,4)
  header.writeUInt32LE(header.length+size,8)
  header.writeUInt32LE(header.length-28,12)
  header.write('JSON',16)
  json.copy(header,20)
  header.writeUInt32LE(size,header.length-8)
  header.writeUInt32LE(0x004e4942,header.length-4)
  return {bytes:Buffer.concat([header,...data.map(a=>Buffer.from(a.buffer))]),data}
}

test('packed geometry round-trips positions, texture repeats and triangle winding',async()=>{
  const {bytes}=fixture()
  const packed=await pack(bytes)
  assert.deepEqual(packed.bytes,(await pack(fixture().bytes)).bytes)
  assert(packed.errors.POSITION<.0001)
  assert(packed.errors.TEXCOORD_0<.0001)
  const b=packed.bytes,end=20+b.readUInt32LE(12)
  const g=JSON.parse(b.toString('utf8',20,end))
  await MeshoptDecoder.ready
  function unpack(index:number) {
    const v=g.bufferViews[g.accessors[index].bufferView]
    const e=v.extensions.EXT_meshopt_compression
    const out=new Uint8Array(v.byteLength)
    const start=end+8+e.byteOffset
    MeshoptDecoder.decodeGltfBuffer(out,e.count,e.byteStride,b.subarray(start,start+e.byteLength),e.mode)
    return out
  }
  const x=new Int16Array(unpack(0).buffer),uv=new Int16Array(unpack(2).buffer)
  const tri=new Uint16Array(unpack(4).buffer)
  const scl=g.nodes[0].scale[0]/32767
  const rep=g.materials[0].normalTexture.extensions.KHR_texture_transform.scale[0]/32767
  const [coords,,source]=fixture().data
  const old=[0,1,2,3]
  const remap=old.map(i=>old.find(k=>[0,1,2].every(j=>Math.abs(x[4*i+j]*scl-coords[3*k+j])<.0001))!)
  assert.equal(new Set(remap).size,4)
  remap.forEach((k,i)=>{
    for(const j of [0,1]) assert(Math.abs(uv[2*i+j]*rep-source[2*k+j])<.0001)
  })
  const winding=Array.from(tri,i=>remap[i]).join('')
  assert.match(winding,/^(012|120|201)(023|230|302)$/)
})

test('paired parts sharing indices receive an identical vertex remap',async()=>{
  const {bytes:b}=await pack(fixture(true).bytes)
  const end=20+b.readUInt32LE(12)
  const g=JSON.parse(b.toString('utf8',20,end))
  assert.equal(g.bufferViews.length,9)
  const payload=(id:number)=>{
    const e=g.bufferViews[g.accessors[id].bufferView].extensions.EXT_meshopt_compression
    return b.subarray(end+8+e.byteOffset,end+8+e.byteOffset+e.byteLength)
  }
  for(let k=0;k<4;k++) assert.deepEqual(payload(k),payload(k+5))
})

test('preserve a moving skin in bind space and normalize every joint blend',async()=>{
  const {bytes}=fixture()
  const end=20+bytes.readUInt32LE(12)
  const g=JSON.parse(bytes.toString('utf8',20,end))
  const pieces=[bytes.subarray(end+8)]
  function add(type:string,componentType:number,count:number,data:Uint8Array|Float32Array) {
    const v={buffer:0,byteOffset:g.buffers[0].byteLength,byteLength:data.byteLength}
    g.buffers[0].byteLength+=data.byteLength
    pieces.push(Buffer.from(data.buffer))
    return g.accessors.push({type,componentType,count,bufferView:g.bufferViews.push(v)-1})-1
  }
  const attrs=g.meshes[0].primitives[0].attributes
  attrs.JOINTS_0=add('VEC4',5121,4,new Uint8Array([0,1,0,0,0,1,0,0,1,0,0,0,0,1,0,0]))
  attrs.WEIGHTS_0=add('VEC4',5126,4,new Float32Array([1,0,0,0,.5,.5,0,0,.7,.3,0,0,.35,.65,0,0]))
  const bind=new Float32Array(32)
  for(let i=0;i<16;i+=5) bind[i]=bind[i+16]=1
  bind[28]=-.16
  const inverse=add('MAT4',5126,2,bind)
  g.nodes=[{mesh:0,skin:0},{children:[2]},{translation:[.16,0,0]}]
  g.skins=[{joints:[1,2],inverseBindMatrices:inverse}]
  const json=Buffer.from(JSON.stringify(g))
  const size=Math.ceil(json.length/4)*4
  const raw=Buffer.concat([bytes.subarray(0,20),json,Buffer.alloc(size-json.length,32),bytes.subarray(end,end+8),...pieces])
  raw.writeUInt32LE(raw.length,8)
  raw.writeUInt32LE(size,12)
  raw.writeUInt32LE(g.buffers[0].byteLength,20+size)
  await assert.rejects(packRigid(raw),/Expected rigid geometry/)
  const packed=await pack(raw)
  assert.equal(packed.errors.POSITION,0)
  assert.equal(packed.errors.JOINTS_0,0)
  assert(packed.errors.WEIGHTS_0<.004)
  const b=packed.bytes,start=28+b.readUInt32LE(12)
  const result=JSON.parse(b.toString('utf8',20,start-8))
  assert.equal(result.nodes[0].scale,undefined)
  const v=result.bufferViews[result.accessors[inverse].bufferView]
  assert.deepEqual(b.subarray(start+v.byteOffset,start+v.byteOffset+v.byteLength),Buffer.from(bind.buffer))
  const a=result.accessors[attrs.WEIGHTS_0]
  assert(a.normalized && a.componentType===5121)
  const e=result.bufferViews[a.bufferView].extensions.EXT_meshopt_compression
  const out=new Uint8Array(16)
  await MeshoptDecoder.ready
  MeshoptDecoder.decodeGltfBuffer(out,4,4,b.subarray(start+e.byteOffset,start+e.byteOffset+e.byteLength),e.mode)
  for(let i=0;i<16;i+=4) assert.equal(out[i]+out[i+1]+out[i+2]+out[i+3],255)
})

test('keep the loss field only on worn surfaces and preserve shared edges',async()=>{
  const {bytes}=fixture(true)
  const end=20+bytes.readUInt32LE(12)
  const g=JSON.parse(bytes.toString('utf8',20,end))
  g.materials[0].name='m21'
  g.materials.push({name:'m70'})
  g.meshes[1].primitives[0].material=1
  const values=new Float32Array([1,.785,0,.219])
  const mask={buffer:0,byteOffset:g.buffers[0].byteLength,byteLength:values.byteLength}
  g.buffers[0].byteLength+=mask.byteLength
  const info={type:'SCALAR',componentType:5126,count:4,bufferView:g.bufferViews.push(mask)-1}
  const append=()=>g.accessors.push(info)-1
  g.meshes[0].primitives[0].attributes._LOSS=append()
  g.meshes[1].primitives[0].attributes._LOSS=append()
  const json=Buffer.from(JSON.stringify(g))
  const n=Math.ceil(json.length/4)*4
  const raw=Buffer.concat([bytes.subarray(0,20),json,Buffer.alloc(n-json.length,32),
    bytes.subarray(end),Buffer.from(values.buffer)])
  raw.writeUInt32LE(raw.length,8)
  raw.writeUInt32LE(n,12)
  raw.writeUInt32LE(g.buffers[0].byteLength,20+n)
  const {bytes:b,errors}=await pack(raw)
  const data=28+b.readUInt32LE(12)
  const result=JSON.parse(b.toString('utf8',20,data-8))
  const [plain,broken]=[0,1].map(i=>result.meshes[i].primitives[0])
  assert.equal(plain.attributes._LOSS,undefined)
  assert.equal(result.accessors.length,10)
  assert.equal(plain.indices,broken.indices)
  const attr=result.accessors[broken.attributes._LOSS]
  assert(attr.normalized && attr.type==='SCALAR' && attr.componentType===5120)
  const v=result.bufferViews[attr.bufferView]
  const m=v.extensions.EXT_meshopt_compression
  const out=new Uint8Array(v.byteLength)
  await MeshoptDecoder.ready
  MeshoptDecoder.decodeGltfBuffer(out,m.count,m.byteStride,
    b.subarray(data+m.byteOffset,data+m.byteOffset+m.byteLength),m.mode)
  assert.deepEqual([...out.filter((_,i)=>i%4===0)].sort((a,b)=>a-b),[0,28,100,127])
  assert(errors._LOSS<.004)
  const empty=Buffer.from(raw)
  empty.write('_NONE',empty.lastIndexOf('_LOSS'))
  await assert.rejects(pack(empty),/Missing cover-loss/)
  raw.writeFloatLE(1.01,raw.length-4)
  await assert.rejects(pack(raw))
})

test('instance translations stay in metres when quantizing a template',async()=>{
  const {bytes}=fixture()
  const a=[.123,-.721,1.453,.00123,0,.6,.8,0]
  const b=[0,0,0,.009,0,0,0,1]
  const {bytes:out}=await pack(bytes,false,{g01:[a,b]})
  const json=validateGlb(out)
  const g=JSON.parse(json)
  assert(g.extensionsRequired.includes('EXT_mesh_gpu_instancing'))
  const node=g.nodes[0],keys=node.extensions.EXT_mesh_gpu_instancing.attributes
  await MeshoptDecoder.ready
  function decode(id:number) {
    const v=g.bufferViews[g.accessors[id].bufferView]
    const e=v.extensions.EXT_meshopt_compression
    const data=new Uint8Array(v.byteLength)
    const start=28+out.readUInt32LE(12)+e.byteOffset
    MeshoptDecoder.decodeGltfBuffer(data,e.count,e.byteStride,out.subarray(start,start+e.byteLength),e.mode)
    return data.buffer
  }
  const positions=new Float32Array(decode(keys.TRANSLATION))
  const scales=new Float32Array(decode(keys.SCALE))
  const quats=new Int16Array(decode(keys.ROTATION))
  for(const [i,row] of [a,b].entries()){
    for(let j=0;j<3;j++){
      assert(Math.abs(positions[3*i+j]*node.scale[j]-row[j])<1.e-6)
      assert(Math.abs(scales[3*i+j]-row[3])<1.e-8)
    }
    for(let j=0;j<4;j++)assert(Math.abs(quats[4*i+j]/32767-row[j+4])<.00002)
  }
  const altered=Buffer.from(out)
  altered.write(json.replace('"ROTATION"','"_UNKNOWN"'),20)
  assert.throws(()=>validateGlb(altered))
  const template=Buffer.from(bytes)
  const source=JSON.parse(bytes.toString('utf8',20,20+bytes.readUInt32LE(12)))
  for(const name of ['m71','m76']){
    source.materials=[{name}]
    template.write(JSON.stringify(source).padEnd(bytes.readUInt32LE(12)),20)
    await assert.rejects(pack(template),/Missing placement/)
  }
  await assert.rejects(pack(bytes,false,{g01:[]}))
  await assert.rejects(pack(bytes,false,{g01:[[0,0,0,-.1,0,0,0,1]]}))
  await assert.rejects(pack(bytes,false,{g01:[[0,0,0,.1,0,0,0,0]]}))
  await assert.rejects(pack(bytes,false,{g03:[a]}),/Unknown placement/)
})

test('world-mapped surfaces keep positions without fabricating texture coordinates',async()=>{
  const {bytes}=fixture()
  const n=bytes.readUInt32LE(12)
  const g=JSON.parse(bytes.toString('utf8',20,20+n))
  const p=g.meshes[0].primitives[0]
  p.attributes={POSITION:0,NORMAL:1}
  p.indices=2
  g.accessors.splice(2,2)
  const input=()=>{
    const data=Buffer.from(bytes)
    data.write(JSON.stringify(g).padEnd(n),20)
    return data
  }
  await assert.rejects(pack(input()),/Textures require/)
  g.materials=[{pbrMetallicRoughness:{baseColorTexture:{index:0}}}]
  await assert.rejects(pack(input()),/Textures require/)
  g.materials=[{name:'m77'}]
  const {bytes:b,errors}=await pack(input())
  const mesh=JSON.parse(validateGlb(b))
  assert(errors.POSITION<.0001)
  assert.deepEqual(mesh.meshes[0].primitives[0].attributes,p.attributes)
  for(const list of [mesh.extensionsRequired,mesh.extensionsUsed])
    assert(!list.includes('KHR_texture_transform'))
})

test('weld rigid records only after quantization and keep UV and tangent seams',async()=>{
  function split(change:'one'|'uv'|'tangent'|'normal') {
    const {bytes}=fixture()
    const body=28+bytes.readUInt32LE(12)
    // The last two corners occupy the same quantization cell. The two
    // triangles use opposite windings and share the first two corners.
    const p=new Float32Array(bytes.buffer,bytes.byteOffset+body,12)
    p.set([p[2*3]+.000001,p[2*3+1],p[2*3+2]],9)
    const n=new Float32Array(bytes.buffer,p.byteOffset+p.byteLength,12)
    if(change==='normal') n[11]=-1
    const uv=new Float32Array(bytes.buffer,n.byteOffset+n.byteLength,8)
    if(change!=='uv') uv.set(uv.slice(4,6),6)
    const t=new Float32Array(bytes.buffer,uv.byteOffset+uv.byteLength,16)
    if(change==='tangent') t[15]=-1
    new Uint16Array(bytes.buffer,t.byteOffset+t.byteLength,6).set([0,1,2,0,3,1])
    return bytes
  }
  for(const mode of ['one','uv','tangent','normal'] as const) {
    const {bytes,remaps,errors}=await packRigid(split(mode))
    const g=JSON.parse(validateGlb(bytes)),count=mode==='one'?3:4
    assert.equal(remaps[0].length,4)
    assert.equal(new Set(remaps[0]).size,count)
    assert(errors.POSITION<.0001)
    for(const a of g.accessors.slice(0,4)) assert.equal(a.count,count)
    const v=g.bufferViews[g.accessors[4].bufferView]
    const e=v.extensions.EXT_meshopt_compression
    const start=28+bytes.readUInt32LE(12)+e.byteOffset
    await MeshoptDecoder.ready
    const out=new Uint8Array(v.byteLength)
    MeshoptDecoder.decodeGltfBuffer(out,e.count,e.byteStride,bytes.subarray(start,start+e.byteLength),e.mode)
    const indices=new Uint16Array(out.buffer)
    assert.equal(new Set(indices).size,count)
    if(count===3) {
      const [a,b,c]=indices
      assert.equal(new Set([a,b,c]).size,3)
      const rev=[a,c,b,a,c].join('')
      assert(rev.includes(indices.slice(3).join('')))
    }
  }
  const {bytes}=fixture(true)
  assert.deepEqual((await packRigid(bytes)).bytes,(await pack(bytes)).bytes)
})
