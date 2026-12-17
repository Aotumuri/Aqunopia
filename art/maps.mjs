// Convert the two full-size maps of a packed, original sculpture.
// Keep full chroma resolution. Red and green carry tangent directions.
import { execFileSync } from 'node:child_process'
import assert from 'node:assert/strict'
import { readFileSync, writeFileSync } from 'node:fs'
import { fileURLToPath } from 'node:url'
import { validateGlb } from '../tools/assets.mjs'
import { replaceMaps } from '../tools/shared.mjs'
import { samples } from './refilter.mjs'

const header=Buffer.from('P6\n1024 1024\n255\n')
const length=3*1024**2,maxBuffer=length*2
function raster(png) {
  const {width,height,rows}=samples(png)
  assert(width===1024 && height===1024)
  const ppm=Buffer.alloc(header.length+length)
  header.copy(ppm)
  for(let i=0;i<height;i++) {
    const offset=i*(width*3+1)+1
    rows.copy(ppm,header.length+i*width*3,offset,offset+width*3)
  }
  return ppm
}

function error(a,b,normal) {
  assert(a.length===b.length && b.subarray(0,header.length).equals(header))
  const angles=normal?new Float32Array(length/3):null
  let sum=0,max=0
  for(let i=header.length,j=0;i<a.length;i+=3,j++) {
    let dot=0,x=0,y=0
    for(let k=i;k<i+3;k++) {
      const u=a[k]-127.5,v=b[k]-127.5
      const d=Math.abs(u-v)
      sum+=d*d
      if(d>max) max=d
      x+=u*u
      y+=v*v
      dot+=u*v
    }
    if(angles) angles[j]=180/Math.PI*Math.acos(Math.min(1,Math.max(-1,dot/Math.sqrt(x*y))))
  }
  angles?.sort()
  return {psnr:+(10*Math.log10(255**2*length/sum)).toFixed(2),max,
    ...(angles?{degrees:[.5,.95,.99,1].map(p=>+angles[Math.floor((angles.length-1)*p)].toFixed(2))}:{})}
}

export function compress(data,color,normal) {
  const g=JSON.parse(validateGlb(data))
  assert.equal(g.images.length,2)
  assert.equal(g.materials.length,1)
  const m=g.materials[0]
  const vector=g.textures[m.normalTexture.index].source
  assert.notEqual(vector,g.textures[m.pbrMetallicRoughness.baseColorTexture.index].source)
  const report=[]
  const glb=replaceMaps(data,(png,index)=>{
    const quality=index===vector?normal:color
    assert(Number.isInteger(quality) && quality>=1 && quality<=100)
    const ppm=raster(png)
    const jpeg=execFileSync('cjpeg',['-quality',String(quality),'-sample','1x1','-optimize'],{input:ppm,maxBuffer})
    const check=execFileSync('djpeg',['-rgb'],{input:jpeg,maxBuffer})
    report.push({normal:index===vector,quality,bytes:jpeg.length,...error(ppm,check,index===vector)})
    return jpeg
  },'image/jpeg')
  validateGlb(glb)
  return {glb,report}
}

if(process.argv[1]===fileURLToPath(import.meta.url)) {
  const [src,dest,color,normal]=process.argv.slice(2)
  assert(src && dest && src!==dest)
  const {glb,report}=compress(readFileSync(src),Number(color),Number(normal))
  writeFileSync(dest,glb,{flag:'wx'})
  console.log(JSON.stringify({bytes:glb.length,report}))
}
