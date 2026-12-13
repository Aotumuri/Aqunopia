// Re-encode licensed color, GL-normal and roughness inputs at original
// resolution. Do not subsample chroma in the tangent field. No metadata.
import { execFileSync } from 'node:child_process'
import { readFileSync, writeFileSync } from 'node:fs'
import { join } from 'node:path'
import { checkSurface } from '../tools/assets.mjs'
import { digest } from '../tools/shared.mjs'

const [source,out,quality]=process.argv.slice(2)
const inputDigests=[
  '7e1f1ce252c30d36fe442fcc529183b87cad112d26f6f656705172128efd936e',
  'a08c85d5c5b57484892ecfc0569512ecfd75d4e499a15bc142779aaf61d8d6a7',
  '308e154e8b68c79e119609bfc6a724299b1454e52c68b90fa9f5814cff5b18dc',
  'ea41cf6eef931346e43071a2ec7c1fced87e1e42eee565fe5600484fdcfe2b06',
  '9dd8e0ef4e845290d44b7007ea257330a971eda51f11be16dbc5aa8c5583e3ac',
  'cd61be42e46dc8db5a35d83b6d721607e63da066191318cf0687a60a21f587ef',
]
const limit=8*1024*1024
function decode(input) {
  return execFileSync('djpeg',[],{input,maxBuffer:limit})
}

function psnr(a,b) {
  if(a.length!==b.length) throw new Error('Channel layout mismatch')
  let total=0
  for(let i=0;i<a.length;i++) total+=(a[i]-b[i])**2
  const length=Math.floor(a.length/1048576)*1048576
  return 10*Math.log10(255*255*length/total)
}

for(const [n,name] of ['seaside_rock','rocks_ground_06'].entries()) {
  for(const [i,channel] of ['diff','nor_gl','rough'].entries()) {
    const id=3*n+i
    const path=join(source,name+'_'+channel+'_1k.jpg')
    const ref=readFileSync(path)
    if(digest(ref)!==inputDigests[id]) throw new Error('Unexpected source '+path)
    const input=decode(ref)
    const q=quality??['89','94','86'][i]
    const data=execFileSync('cjpeg',['-quality',q,'-sample','1x1','-optimize'],{input,maxBuffer:limit})
    checkSurface(data)
    console.log(id,q,ref.length,data.length,psnr(input,decode(data)).toFixed(2),digest(data))
    writeFileSync(join(out,'r'+id+'.jpg'),data)
  }
}
