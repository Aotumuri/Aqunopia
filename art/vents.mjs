import { contacts } from './bounds.mjs'
import { load } from '../tools/skins.mjs'
import { chimneys } from '../src/geometry/chimneys.ts'
import { STRIDE } from '../src/geometry/mesh.ts'
import { readFile, writeFile } from 'node:fs/promises'
import { fileURLToPath } from 'node:url'
import assert from 'node:assert/strict'

// The U component identifies one closed group of connected mineral lobes.
// Quantized and streaming contours must fit the same six solids.
async function limits(rows,id) {
  const hulls=rows.map(()=>contacts())
  for(let cut=0;cut<3;cut++) {
    const root=await load(id+cut)
    root.traverse(o=>{
      if(!o.isMesh) return
      const {position:p,uv}=o.geometry.attributes
      assert(o.position.lengthSq()===0 && o.quaternion.w===1)
      const s=o.scale.x
      assert.equal(s,o.scale.y)
      assert.equal(s,o.scale.z)
      for(let i=0;i<p.count;i++) {
        const k=uv.getX(i)*5
        assert(Math.abs(k-Math.round(k))<.0002)
        hulls[Math.round(k)].point(p.getX(i)*s,p.getY(i)*s,p.getZ(i)*s)
      }
    })
  }
  const v=chimneys(rows).vertices
  for(let at=0;at<v.length;at+=STRIDE) {
    const i=Math.round(5*v[at+10])
    hulls[i].point(v[at],v[at+1],v[at+2])
  }
  return hulls.map(o=>o.extent())
}

export async function bake() {
  const layout=JSON.parse(await readFile(new URL('chimneys.json',import.meta.url)))
  const lines=['// Generated from the compacted GLBs by node art/vents.mjs.',
    "import { profile } from './envelope.ts'",'','export const vents=[']
  for(const [i,name] of ['needle','saddle','stump'].entries()) {
    const rows=layout[name],id=4140+i*10
    const hulls=await limits(rows,id)
    lines.push('  {id:'+id+',rows:[')
    for(const row of rows) lines.push('    '+JSON.stringify(row)+',')
    lines.push('  ],hulls:[')
    for(const h of hulls) lines.push('    profile('+JSON.stringify(h)+'),')
    lines.push('  ]},')
  }
  return lines.concat('] as const','').join('\n')
}

if(process.argv[1]===fileURLToPath(import.meta.url))
  await writeFile(new URL('../src/world/vents.ts',import.meta.url),await bake())
