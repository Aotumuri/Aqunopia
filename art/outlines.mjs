// Measure from outside so that the distant profile retains overhangs.
// The reference point is inside the buried core on each mesh.
import assert from 'node:assert/strict'
import { fileURLToPath } from 'node:url'
import { writeFile } from 'node:fs/promises'
import { deposits } from '../src/geometry/deposits.ts'
import { load, T } from '../tools/skins.mjs'

const pivot=-.163,shallow=-.021
const pitch=[-1.556,-.772,-.231,.033,.272,.441,.646,.871,1.191,1.556]

// Spend more bearings parallel to the bed, just beneath the sand.
const shoal=[-1.556,-.611,-.153,.051,.141,.217,.347,.539,.88,1.556]

async function outline(id,bed) {
  const count=bed?48:16
  const parts=(await load(id)).children
  assert.equal(parts.length,1)
  const [mesh]=parts
  assert(mesh.isMesh)
  mesh.updateWorldMatrix(true,false)
  const origin=new T.Vector3(0,bed?shallow:pivot,0),ray=new T.Raycaster()
  const direction=new T.Vector3(),point=new T.Vector3()
  const ring=y=>Array.from({length:count},(_,i)=>{
    const a=i*2*Math.PI/count
    direction.set(Math.sin(a)*Math.cos(y),Math.sin(y),Math.cos(a)*Math.cos(y))
    ray.set(point.copy(origin).add(direction),direction.negate())
    const hit=ray.intersectObject(mesh,false)[0]
    assert(hit && hit.distance<1)
    return Math.round(1000*(1-hit.distance))
  })
  return (bed?shoal:pitch).map(ring)
}

export async function bake() {
  const lines=['// Radii in millimetres from node art/outlines.mjs.',
    'const steep='+JSON.stringify(pitch)+',low='+JSON.stringify(shoal),
    'export const outlines:Record<number,{bed:boolean,pivot:number,angles:number[],radii:number[][]}>={']
  for(const {seed,id,bed} of Object.values(deposits)){
    lines.push('  '+seed+':{bed:'+bed+',pivot:'+(bed?shallow:pivot)+',angles:'+(bed?'low':'steep')+',radii:[')
    for(const row of await outline(id,bed)) lines.push('    ['+row.join(',')+'],')
    lines.push('  ]},')
  }
  return lines.concat('}','').join('\n')
}

if(process.argv[1]===fileURLToPath(import.meta.url))
  await writeFile(new URL('../src/geometry/outlines.ts',import.meta.url),await bake())
