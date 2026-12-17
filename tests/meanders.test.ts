import { test } from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { digest } from '../tools/shared.mjs'
import { TAU, vec } from '../src/core/math.ts'
import { colony, boundary, smallGrowth } from '../src/world/colonies.ts'
import { profiles } from '../src/world/profiles.ts'
import { side, folds } from '../src/render/folds.ts'
import { validateGlb } from '../tools/assets.mjs'

const forms=['lobe','fluted','veined','furrow'] as const
const bases=[50,4210,4220,4230]

test('the same phase selects preview, solid and both visible detail bands at any location',()=>{
  for(let j=0;j<48;j++) {
    const slot=j%4,key=forms[slot],base=bases[slot]
    const p=vec(j%2?-430:2**33,-12.76,415)
    const plant={model:'lobe',phase:(j+.5)*TAU/48,size:1.514,tone:1.09,p,yaw:2.81,pitch:.152,priority:0,fixed:true}
    const preview=smallGrowth(plant)
    assert.deepEqual(preview,{...plant,model:key})
    assert.equal(boundary(plant)?.planes,profiles[key].planes)
    const seen:number[][]=[]
    const renderer={eye:vec(),visible:()=>true,sy:.5,canvas:{height:1000},
      assets:{budding(id:number,cut:number,where:typeof p,yaw:number,size:number,tint:number[],sway:boolean,pitch:number){
        assert.deepEqual(where,p)
        assert.equal(pitch,plant.pitch)
        assert.equal(yaw,plant.yaw)
        assert.equal(size,plant.size)
        assert(!sway && tint.every(v=>v>0))
        seen.push([id,Math.round(100*cut)])
        return true
      }}} as unknown as Parameters<typeof colony>[0]
    for(const px of [419,329,182,117,57,24]) {
      assert.equal(colony(renderer,plant,1,(1000*plant.size/px)**2),px>24)
    }
    assert.deepEqual(seen,[[base,0],[base,50],[base+1,0],[base+1,50],[base+2,0]])
  }
})

test('four low-pass previews correspond to four original near bakes',()=>{
  const field=Buffer.from(folds,'base64')
  assert.equal(field.length,side*side/4)
  const patches=new Set<string>()
  const coatings=new Set<string>()
  for(const [i,id] of bases.entries()) {
    const start=Math.floor(i/2)*side*side/8+(i%2)*side/8
    patches.add(Buffer.concat(Array.from({length:side/2},(_,row)=>{
      const k=start+row*side/4
      return field.subarray(k,k+side/8)
    })).toString('base64'))
    let last=Infinity
    for(let lod=0;lod<3;lod++) {
      const bytes=readFileSync(new URL('../assets/'+(id+lod)+'.glb',import.meta.url))
      const g=JSON.parse(validateGlb(bytes))
      assert.equal(g.images.length,2)
      const triangles=g.accessors[g.meshes[0].primitives[0].indices].count/3
      assert(triangles<last)
      last=triangles
      assert.equal(g.materials[0].name==='m84',lod===0)
      for(const {mimeType,bufferView} of g.images) {
        assert.equal(mimeType,lod?'image/png':'image/jpeg')
        if(lod) continue
        const v=g.bufferViews[bufferView],k=28+bytes.readUInt32LE(12)+v.byteOffset
        coatings.add(digest(bytes.subarray(k,k+v.byteLength)))
      }
    }
  }
  assert.equal(patches.size,4)
  assert.equal(coatings.size,8)
})
