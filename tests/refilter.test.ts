import {test} from 'node:test'
import assert from 'node:assert/strict'
import {deflateSync} from 'node:zlib'
import {refilter,samples} from '../art/refilter.mjs'
import {chunk} from '../tools/png.mjs'

function source(colours:number,type=2) {
  const width=96,height=32
  const header=Buffer.alloc(13)
  header.writeUInt32BE(width)
  header.writeUInt32BE(height,4)
  header[8]=8
  header[9]=type
  const stride=width*3+1
  const rows=Buffer.alloc(height*stride),filtered=Buffer.alloc(rows.length)
  for(let y=0;y<height;y++){
    let j=stride*y
    const filter=y%5
    filtered[j++]=filter
    for(let x=0;x<width;x++){
      const c=(x+y*width)%colours
      rows.writeUIntBE((c*1342171)%0x1000000,j,3)
      for(let k=0;k<3;k++,j++){
        const left=x?rows[j-3]:0
        const above=y?rows[j-stride]:0
        const corner=x && y?rows[j-3-stride]:0
        const ref=left+above-corner
        const nearest=[left,above,corner].sort((a,b)=>Math.abs(a-ref)-Math.abs(b-ref))[0]
        const base=[0,left,above,Math.floor((left+above)/2),nearest][filter]
        filtered[j]=rows[j]-base
      }
    }
  }
  const data=deflateSync(filtered,{level:0})
  const png=Buffer.concat([Buffer.from('89504e470d0a1a0a','hex'),chunk('IHDR',header),
    chunk('sRGB',Buffer.of(0)),chunk('IDAT',data.subarray(0,13)),
    chunk('IDAT',data.subarray(13)),chunk('IEND',Buffer.alloc(0))])
  return {png,rows}
}

for(const colours of [2,256,257,859]) {
  test('preserve RGB samples across every row predictor and '+colours+' colours',()=>{
    const {png,rows}=source(colours)
    const compact=refilter(png)
    assert.deepEqual(samples(png)?.rows,rows)
    assert(compact.length<png.length)
    assert.equal(compact[25],colours>256?2:3)
    assert.deepEqual(samples(compact),samples(png))
    assert.deepEqual(refilter(compact),compact)
  })
}

test('leave other channel layouts alone and catch damaged data',()=>{
  const rgba=source(3,6).png
  assert.equal(refilter(rgba),rgba)
  const {png}=source(82)
  png[70]^=16
  assert.throws(()=>refilter(png))
})
