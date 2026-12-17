import { test } from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { replaceMaps } from '../tools/shared.mjs'
import { validateGlb } from '../tools/assets.mjs'

const load=(file:string)=>readFileSync(new URL('../assets/'+file,import.meta.url))

test('image replacement preserves the vertex payload and validates the declared format',()=>{
  const model=load('30.glb'),jpg=load('r0.jpg')
  const before=JSON.parse(validateGlb(model))
  const out=replaceMaps(model,()=>jpg,'image/jpeg')
  const after=JSON.parse(validateGlb(out))
  const first=before.images[0].bufferView
  const prefix=before.bufferViews[first].byteOffset
  assert.deepEqual(after.bufferViews.slice(0,first),before.bufferViews.slice(0,first))
  const start=(b:Buffer)=>28+b.readUInt32LE(12)
  assert.deepEqual(out.subarray(start(out),start(out)+prefix),model.subarray(start(model),start(model)+prefix))
  for(const image of after.images) {
    assert.equal(image.mimeType,'image/jpeg')
    const v=after.bufferViews[image.bufferView]
    const offset=start(out)+v.byteOffset
    assert.deepEqual(out.subarray(offset,offset+v.byteLength),jpg)
    const altered=Buffer.from(out)
    altered.writeUInt16BE(0xfffe,offset+20)
    assert.throws(()=>validateGlb(altered),/metadata/)
    altered.writeUInt16BE(jpg.readUInt16BE(20),offset+20)
    altered[offset+v.byteLength-1]=0
    assert.throws(()=>validateGlb(altered))
  }
  assert.throws(()=>replaceMaps(model,()=>jpg))
  assert.throws(()=>replaceMaps(model,()=>jpg,'image/webp'),/format/)
  assert.throws(()=>replaceMaps(model,(png:Buffer)=>png,'image/jpeg'),/JFIF/)
  assert.throws(()=>replaceMaps(model,()=>Buffer.concat([jpg,Buffer.of(0)]),'image/jpeg'),/data/)
})
