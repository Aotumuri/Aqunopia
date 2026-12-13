// Pack shell grain and the fine crevices into a color texture. The second
// map stores the GL tangent slopes and roughness. No source metadata.
import { execFileSync } from 'node:child_process'
import assert from 'node:assert/strict'
import { readFileSync,writeFileSync } from 'node:fs'
import { join } from 'node:path'
import { checkSurface } from '../tools/assets.mjs'
import { digest } from '../tools/shared.mjs'

const [dir,out,color='84',slope='88']=process.argv.slice(2)
const hashes={
  diff:'2a016af5b70e86124cbfe044aff71367dac8884ec013f9ffdae1878b329f295c',
  nor_gl:'df52db3b8a02000ebb411d7dcbee06a005e9f75242eb0e92ee086a29704e2ff8',
  ao:'fb0399d2105c0cc25dfa8c86f7fc8e4a439392c6565a63fd9be1cbdc700a93aa',
  rough:'119384bc339dac5721b0893e487f8b3041da706fce5411e25a3eabec72f7e0e3',
}
const pixels=1024**2,header=Buffer.from('P6\n1024 1024\n255\n')
const maxBuffer=8*1024**2
function decode(input) {
  const raw=execFileSync('djpeg',['-rgb'],{input,maxBuffer})
  assert.equal(raw.length,header.length+pixels*3)
  assert(raw.subarray(0,header.length).equals(header))
  return raw.subarray(header.length)
}
function load(map) {
  const jpeg=readFileSync(join(dir,'coast_sand_04_'+map+'_1k.jpg'))
  assert.equal(digest(jpeg),hashes[map])
  return decode(jpeg)
}
function encode(data,id,q) {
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
const diffuse=load('diff'),normal=load('nor_gl'),access=load('ao'),rough=load('rough')
for(let i=0;i<diffuse.length;i+=3){
  const open=access[i]/255
  const weight=.47+.67*open
  for(let c=0;c<3;c++) diffuse[i+c]=Math.min(255,Math.round(diffuse[i+c]*weight))
  normal[i+2]=rough[i]
}
encode(diffuse,6,color)
encode(normal,7,slope)
