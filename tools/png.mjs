import assert from 'node:assert/strict'

const keep=new Set(['IHDR','PLTE','tRNS','sRGB','gAMA','cHRM','IDAT','IEND'])
const magic=Buffer.from([137,80,78,71,13,10,26,10])

// Preserve pixels, alpha and standard color characteristics. Reject unknown
// critical chunks and omit ancillary data like text, location and EXIF.
export function cleanPng(bytes,strict=false) {
  assert(bytes.subarray(0,8).equals(magic),'Invalid PNG signature')
  let cursor=8,pixels=false
  const out=[magic]
  while(cursor+12<=bytes.length) {
    const length=bytes.readUInt32BE(cursor)
    const type=bytes.toString('latin1',cursor+4,cursor+8)
    const next=cursor+12+length
    assert(next<=bytes.length,'Truncated PNG')
    if(cursor===8) assert(type==='IHDR' && length===13)
    if(type==='IDAT') pixels=true
    if(keep.has(type)) out.push(bytes.subarray(cursor,next))
    else assert(!strict && /^[a-z][A-Za-z]{3}$/.test(type),'Unreviewed PNG metadata')
    cursor=next
    if(type==='IEND') {
      assert(!length && cursor===bytes.length && pixels,'Invalid PNG end')
      return strict ? bytes : Buffer.concat(out)
    }
  }
  throw new Error('Missing PNG end')
}
