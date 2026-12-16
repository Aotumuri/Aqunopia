import test from 'node:test'
import assert from 'node:assert/strict'
import { readFile } from 'node:fs/promises'
import { digest } from '../tools/shared.mjs'
import { frondOutline, bundleOutlines } from '../tools/frond-outline.mjs'
import { load, young, FrondPack } from '../tools/skins.mjs'
import { succession } from '../src/render/succession.mjs'

test('first growth keeps every coarse vertex, bend joint, index and world transform',async()=>{
  for(const id of [62,72,82,92,302]) {
    const path=new URL('../assets/'+id+'.glb',import.meta.url)
    const shape=frondOutline(id,await readFile(path))
    const g=await load(id),sketch=young(id-2,shape)
    const parts=[]
    g.updateMatrixWorld(true)
    sketch.updateMatrixWorld(true)
    g.traverse(o=>{if(o.isMesh) parts.push(o)})
    assert.equal(sketch.children.length,parts.length)
    for(const [i,p] of parts.entries()) {
      const first=sketch.children[i]
      assert.deepEqual(first.matrixWorld.elements,p.matrixWorld.elements)
      assert.equal(first.material.name,p.material.name)
      assert.equal(first.material.side,p.material.side)
      assert.deepEqual(first.geometry.index.array,p.geometry.index.array)
      const src=p.geometry.attributes,attrs=first.geometry.attributes
      const names=['position','normal','color']
      if(src._hinge) names.push('uv','_hinge','_flex1','_flex2','_tip')
      assert.deepEqual(Object.keys(attrs),names)
      for(const k of names) {
        assert.equal(attrs[k].count,src[k].count)
        assert.equal(attrs[k].itemSize,src[k].itemSize)
        assert.equal(attrs[k].normalized,src[k].normalized)
        for(let j=0;j<src[k].count;j++)
          for(let c=0;c<src[k].itemSize;c++)
            assert.equal(attrs[k].getComponent(j,c),src[k].getComponent(j,c))
      }
    }
  }
})

test('a faster successor waits for the active pair to settle without resetting its clock',()=>{
  const state={}
  const step=(frame:number,wanted:number)=>{
    succession(state,frame,frame/60,wanted)
    assert(state.cut>=0 && state.cut<1)
  }
  step(0,73)
  step(1,72)
  assert.deepEqual([state.front,state.next,state.cut],[73,72,0])
  for(let f=2;f<=15;f++) {
    const previous=state.cut
    step(f,f<4?71:70)
    assert.deepEqual([state.front,state.next],[73,72])
    assert(state.cut>previous)
    const expected={...state}
    step(f,70)
    assert.deepEqual(state,expected)
  }
  for(let i=16;i<35;i++) step(i,70)
  assert.deepEqual([state.front,state.next,state.cut],[70,70,0])
})

test('redrawing the same simulation sample preserves the active pair and its pending successor',()=>{
  const state={}
  succession(state,1,11,73)
  for(const [i,id] of [[2,72],[3,72],[4,70]]) {
    const time=11+.027*i
    const f=i*3-4
    succession(state,f,time,id)
    const first={...state}
    for(let draw=1;draw<=2;draw++) {
      succession(state,f+draw,time,id)
      assert.deepEqual(state,{...first,frame:f+draw})
    }
    assert.deepEqual([state.front,state.next],[73,72])
    if(i>2) assert(state.cut>0 && state.cut<1)
  }
  succession(state,11,11.311,70)
  assert.deepEqual([state.front,state.next,state.cut],[72,70,0])
})

test('a new arrival on a paused clock or a skipped frame discards stale detail transitions',()=>{
  for(const [i,time] of [[9,.12],[5,.11],[5,.09],[5,.41]]) {
    const state={}
    succession(state,3,.1,303)
    succession(state,4,.11,302)
    succession(state,i,time,300)
    assert.deepEqual([state.front,state.next,state.cut],[300,300,0])
  }
})

test('one optional packet serves the whole forest and rejects damaged streams',async()=>{
  const src={}
  for(const id of [62,72,82,92,302]) {
    const b=await readFile(new URL('../assets/'+id+'.glb',import.meta.url))
    src[id-2]=frondOutline(id,b)
  }
  const {content,layout}=bundleOutlines(src)
  const source={layout,url:'assets/k0.bin?'+digest(content).slice(0,16)}
  const lib={pending:0,requests:0,failures:0}
  let packet=Uint8Array.from(content)
  packet[812]^=9
  const pack=new FrondPack(source,async()=>packet.buffer,lib)
  const first=pack.request()
  assert.equal(pack.request(),first)
  await first
  assert.equal(lib.failures,1)
  assert.equal(pack.shapes,undefined)
  assert.equal(pack.request(),undefined)
  packet=Uint8Array.from(content)
  pack.retry=0
  await pack.prepare()
  assert.equal(pack.bytes,packet.length)
  for(const [k,rows] of Object.entries(src)) {
    const recovered=pack.shapes[k]
    assert.equal(recovered.length,rows.length)
    rows.forEach((row,i)=>{
      for(let j=2;j<row.length;j++) assert.deepEqual(Buffer.from(recovered[i][j]),row[j])
    })
  }
  assert.equal(pack.request(),undefined)
  assert.deepEqual(lib,{pending:0,requests:2,failures:1})
})
