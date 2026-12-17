import { test } from 'node:test'
import assert from 'node:assert/strict'
import { readFile } from 'node:fs/promises'
import { digest } from '../tools/shared.mjs'
import { bedOutline, bundleOutlines } from '../tools/frond-outline.mjs'
import { CrustPack, load } from '../tools/skins.mjs'
import { coatings, heightLimit, spreadLimit } from '../src/geometry/reefstone.ts'
import { STRIDE, validate } from '../src/geometry/mesh.ts'

async function packet() {
  const shapes={},scales={}
  for(const family of Object.values(coatings)) for(let i=0;i<3;i++){
    const id=family+i
    const {scale,parts}=bedOutline(await readFile(new URL('../assets/'+id+'.glb',import.meta.url)))
    shapes[id]=parts
    scales[id]=scale
  }
  const {layout,content}=bundleOutlines(shapes)
  const source={layout,scales,url:'assets/k1.bin?'+digest(content).slice(0,16)}
  const lib={requests:0,failures:0,pending:0,frame:1,time:28}
  const bytes=Uint8Array.from(content)
  return {pack:new CrustPack(source,async()=>bytes.buffer,lib),lib,bytes}
}

test('one optional bed packet preserves position, colour, normal and winding of the packed masters',async()=>{
  const {pack,lib}=await packet()
  assert.equal(lib.requests,0)
  assert.equal(pack.rise(),0)
  await pack.request()
  assert.equal(lib.requests,1)
  lib.frame++
  lib.time+=.21
  assert(pack.rise()>0 && pack.rise()<1)
  lib.time+=.36
  lib.frame++
  assert.equal(pack.rise(),1)
  lib.time=0
  lib.frame++
  assert.equal(pack.rise(),1)
  for(const base of Object.values(coatings)) for(let tier=0;tier<3;tier++) {
    const id=base+tier
    const g=await load(id)
    const {geometry,scale}=g.children[0]
    const mesh=pack.geometry(id)
    assert(validate(mesh))
    assert.deepEqual(mesh.indices,Uint32Array.from(geometry.index.array))
    const v=mesh.vertices
    for(let k=0;k<v.length;k+=STRIDE){
      assert(v[k+1]<=heightLimit && Math.hypot(v[k],v[k+2])<=spreadLimit)
      for(const [j,name] of ['position','normal','color'].entries()) {
        const a=geometry.attributes[name]
        assert.equal(a.count,v.length/STRIDE)
        for(let n=0;n<3;n++) {
          const expected=a.getComponent(k/STRIDE,n)*(j===0?scale.x:1)
          assert(Math.abs(v[k+3*j+n]-expected)<1e-6)
        }
      }
    }
  }
  const bad=await packet()
  bad.bytes[421]^=1
  await bad.pack.request()
  assert.equal(bad.lib.failures,1)
  assert.equal(bad.lib.pending,0)
  assert.equal(bad.pack.geometry(4170),undefined)
})
