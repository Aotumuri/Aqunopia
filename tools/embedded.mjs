import { cleanPng } from './png.mjs'
import assert from 'node:assert/strict'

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

// The decoder accepts only streams vetted by one of the two inspectors.
export function embeddedImage(data,type) {
  if(type==='image/png') return cleanPng(data,true)
  assert.equal(type,'image/jpeg','Unexpected embedded image format')
  checkSurface(data)
  return data
}
