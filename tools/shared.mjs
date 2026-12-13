import assert from 'node:assert/strict'
import { createHash } from 'node:crypto'
import { crc32, deflateSync } from 'node:zlib'
import { cleanPng } from './png.mjs'

const align=n=>Math.ceil(n/4)*4
export const digest=b=>createHash('sha256').update(b).digest('hex')

function chunk(type,data) {
  const block=Buffer.alloc(data.length+12)
  block.writeUInt32BE(data.length)
  block.write(type,4)
  data.copy(block,8)
  block.writeUInt32BE(crc32(block.subarray(4,-4)),block.length-4)
  return block
}

// A compact GLB stays valid on its own. Neutral normals and unit
// coefficients also give third-party mesh inspectors a sane preview.
function pixel(r,g,b) {
  const header=Buffer.alloc(13)
  header.writeUInt32BE(1,0)
  header.writeUInt32BE(1,4)
  header[8]=8
  header[9]=2
  return Buffer.concat([Buffer.from('89504e470d0a1a0a','hex'),chunk('IHDR',header),
    chunk('IDAT',deflateSync(Buffer.from([0,r,g,b]))),chunk('IEND',Buffer.alloc(0))])
}

const white=pixel(255,255,255)
const neutral={normal:pixel(128,128,255),factors:white,color:white}

// The offline mesh packer appends image views last, with zero padding.
// Rewrite exactly that tail, keeping the compressed vertex streams,
// accessor offsets, texture transforms and sampler references intact.
export function replaceMaps(data,rewrite) {
  const start=28+data.readUInt32LE(12)
  const g=JSON.parse(data.toString('utf8',20,start-8))
  assert(g.images?.length)
  const first=g.bufferViews.length-g.images.length
  const prefix=g.bufferViews[first].byteOffset
  const binary=[data.subarray(start,start+prefix)]
  let offset=prefix,old=prefix
  for(const [i,image] of g.images.entries()) {
    const v=g.bufferViews[first+i]
    assert.equal(image.bufferView,first+i)
    assert(v.buffer===0 && v.byteOffset===old && image.mimeType==='image/png')
    const png=data.subarray(start+old,start+old+v.byteLength)
    old+=align(v.byteLength)
    const bytes=cleanPng(rewrite(png,i),true)
    const size=align(bytes.length)
    binary.push(bytes,Buffer.alloc(size-bytes.length))
    v.byteLength=bytes.length
    v.byteOffset=offset
    offset+=size
  }
  assert.equal(start+old,data.length)
  g.buffers[0].byteLength=offset
  const json=Buffer.from(JSON.stringify(g)),n=align(json.length)
  const header=Buffer.alloc(28+n,32)
  data.copy(header,0,0,20)
  header.writeUInt32LE(28+n+offset,8)
  header.writeUInt32LE(n,12)
  json.copy(header,20)
  header.writeUInt32LE(offset,n+20)
  header.writeUInt32LE(0x004e4942,n+24)
  return Buffer.concat([header,...binary])
}

export function separateMaps(data,approved,store) {
  const slots=[]
  const compact=replaceMaps(data,(png,i)=>{
    const hash=digest(png)
    const index=approved.findIndex(map=>map.sha256===hash)
    assert(index>=0,'Unapproved shared image')
    const fill=neutral[approved[index].role]
    assert(Buffer.isBuffer(fill),'Unknown image role')
    if(!store.has(index)) store.set(index,png)
    slots[i]=index
    return fill
  })
  const g=JSON.parse(compact.toString('utf8',20,20+compact.readUInt32LE(12)))
  assert(g.textures.length && g.textures.every(t=>slots[t.source]!==undefined && !t.extensions))
  for(const s of g.samplers) assert((s.magFilter??9729)===9729 && (s.minFilter??9987)===9987 &&
    (s.wrapS??10497)===10497 && (s.wrapT??10497)===10497,'Incompatible shared sampler')
  // A round trip must reproduce the complete reviewed model byte for byte.
  assert(replaceMaps(compact,(_,i)=>store.get(slots[i])).equals(data),'Non-reversible image packing')
  return {compact,slots}
}
