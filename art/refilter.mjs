// Offline optimization of RGB8 maps exported by Blender. Keep original
// samples and colour signalling. Fall back when the input is smaller.
import assert from 'node:assert/strict'
import { crc32, deflateSync, inflateSync } from 'node:zlib'
import { chunk, cleanPng } from '../tools/png.mjs'

function predict(a,b,c) {
  const l=Math.abs(b-c),u=Math.abs(a-c),d=Math.abs(a+b-c-c)
  return l<=u && l<=d?a:u<=d?b:c
}

function unfilter(rows,width,height,channels) {
  const stride=width*channels+1
  assert.equal(rows.length,stride*height)
  for(let s=0;s<rows.length;s+=stride) {
    const filter=rows[s]
    assert(filter<=4)
    if(!filter) continue
    for(let i=s+1;i<s+stride;i++) {
      const a=i>s+channels?rows[i-channels]:0
      const b=s?rows[i-stride]:0
      const c=i>s+channels && s?rows[i-stride-channels]:0
      rows[i]+=filter===1?a:filter===2?b:filter===3?(a+b)>>1:predict(a,b,c)
    }
    rows[s]=0
  }
  return rows
}

export function samples(png) {
  cleanPng(png,true)
  const width=png.readUInt32BE(16),height=png.readUInt32BE(20)
  assert(width && height && width*height<=4096*4096,'Unexpected texture size')
  const parts=[],signalling=[]
  const indexed=png[25]===3,channels=indexed?1:3
  if(!png.subarray(24,29).equals(Buffer.from([8,indexed?3:2,0,0,0]))) return
  let palette
  for(let i=8;i<png.length;){
    const end=i+png.readUInt32BE(i)+12,name=png.toString('latin1',i+4,i+8)
    assert.equal(crc32(png.subarray(i+4,end-4)),png.readUInt32BE(end-4))
    if(name==='IDAT') parts.push(png.subarray(i+8,end-4))
    else if(name==='PLTE' && indexed) {
      assert(!palette && end-i<=780 && (end-i)%3===0)
      palette=png.subarray(i+8,end-4)
    }
    else if(['sRGB','cHRM','gAMA'].includes(name)) signalling.push(png.subarray(i,end))
    else if(name!=='IHDR' && name!=='IEND') return
    i=end
  }
  const raw=inflateSync(Buffer.concat(parts),{maxOutputLength:height*(width*channels+1)})
  const rows=unfilter(raw,width,height,channels)
  if(!indexed) return {width,height,rows,signalling}
  assert(palette)
  const expanded=Buffer.alloc(height*(width*3+1))
  let dest=0
  for(let i=0;i<rows.length;i++) {
    if(i%(width+1)===0) {dest++;continue}
    const offset=rows[i]*3
    assert(offset+3<=palette.length)
    expanded[dest++]=palette[offset]
    expanded[dest++]=palette[offset+1]
    expanded[dest++]=palette[offset+2]
  }
  return {width,height,rows:expanded,signalling}
}

function indexed({rows,width,height}) {
  const values=new Map(),table=[]
  const data=Buffer.alloc(height*(width+1))
  let i=0
  for(let y=0;y<height;y++) {
    i++
    for(let x=0;x<width;x++,i+=3) {
      const key=rows.readUIntBE(i,3)
      let index=values.get(key)
      if(index===undefined) {
        if(values.size===256) return
        index=values.size
        values.set(key,index)
        table.push(rows[i],rows[i+1],rows[i+2])
      }
      data[y*(width+1)+x+1]=index
    }
  }
  return {data,table:chunk('PLTE',Buffer.from(table))}
}

export function refilter(png) {
  const rgb=samples(png)
  if(!rgb) return png
  // Quantized normal fields have only a handful of frequent colours.
  // Inter-pixel prediction can cost more than the original samples.
  const palette=indexed(rgb)
  const header=Buffer.from(png.subarray(16,29))
  header[9]=palette?3:2
  const stream=deflateSync(palette?.data??rgb.rows,{level:9})
  const next=Buffer.concat([png.subarray(0,8),chunk('IHDR',header),...rgb.signalling,
    palette?.table??Buffer.alloc(0),chunk('IDAT',stream),chunk('IEND',Buffer.alloc(0))])
  if(next.length>=png.length) return png
  assert.deepEqual(samples(next),rgb,'Texture changed during packing')
  return next
}
