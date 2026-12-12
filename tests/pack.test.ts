import { strict as assert } from 'node:assert'
import { test } from 'node:test'
import { pack } from '../art/pack.mjs'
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
    asset:{version:'2.0'},buffers:[{byteLength:size}],bufferViews:views,nodes:[{mesh:0}],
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
