import { execFileSync } from 'node:child_process'
import assert from 'node:assert/strict'
import { readFileSync,writeFileSync } from 'node:fs'
import { join } from 'node:path'
import { checkSurface } from '../tools/assets.mjs'
import { digest } from '../tools/shared.mjs'

const pixels=1024**2,header=Buffer.from('P6\n1024 1024\n255\n')
const maxBuffer=8*1024**2
function decode(input) {
  const raw=execFileSync('djpeg',['-rgb'],{input,maxBuffer})
  assert.equal(raw.length,header.length+pixels*3)
  assert(raw.subarray(0,header.length).equals(header))
  return raw.subarray(header.length)
}
export function load(dir,prefix,map,hash) {
  const jpeg=readFileSync(join(dir,prefix+'_'+map+'_1k.jpg'))
  assert.equal(digest(jpeg),hash)
  return decode(jpeg)
}
export function encode(out,data,id,q) {
  const input=Buffer.concat([header,data])
  const jpeg=execFileSync('cjpeg',['-quality',q,'-sample','1x1','-optimize'],{input,maxBuffer})
  checkSurface(jpeg)
  const decoded=decode(jpeg)
  const sums=[0,0,0]
  for(let i=0;i<data.length;i++) sums[i%3]+=(data[i]-decoded[i])**2
  const psnr=sums.map(s=>(10*Math.log10(255**2*pixels/s)).toFixed(2))
  console.log(id,q,jpeg.length,psnr.join('/'),digest(jpeg))
  writeFileSync(join(out,'r'+id+'.jpg'),jpeg)
}
