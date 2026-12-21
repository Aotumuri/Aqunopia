import assert from 'node:assert/strict'
import { test } from 'node:test'
import { registerHooks } from 'node:module'
import { pathToFileURL } from 'node:url'
import { aliases } from '../tools/libraries.mjs'

const hooks=registerHooks({
  resolve(key,context,next) {
    if(key==='three') return {url:pathToFileURL(aliases.three).href,shortCircuit:true}
    return next(key,context)
  },
})
const {ImagePool}=await import('../src/render/images.mjs')
hooks.deregister()

test('shared maps coalesce, retain independent transforms and close on the final release',async()=>{
  const owner={textureBytes:17}
  const closed:number[]=[],requested:number[]=[]
  const pool=new ImagePool([0,1,2],async i=>{
    requested.push(i)
    return new Uint8Array([i])
  },owner,async d=>({width:64,height:64,close(){closed.push(d[0])}}))
  const a=pool.acquire([0,1]),b=pool.acquire([0,2])
  await Promise.all([a.ready,b.ready])
  assert.deepEqual(requested,[0,1,2])
  const parser={json:{textures:[{source:0},{source:1}]},associations:new Map()}
  const u=await a.extension(parser).loadTexture(0)
  const v=await b.extension(parser).loadTexture(0)
  assert.equal(u.source,v.source)
  assert.equal(a.storage[0],b.storage[0])
  assert.notEqual(a.storage[1],b.storage[1])
  v.repeat.set(2,1)
  assert.equal(u.repeat.x,1)
  assert(!u.flipY && a.owns(v) && b.owns(u))
  assert(!a.owns(await b.extension(parser).loadTexture(1)))
  assert.equal(pool.transferred,3)
  const bytes=Math.ceil(64*64*16/3)
  assert.equal(owner.textureBytes,17+3*bytes)
  a.release()
  a.release()
  assert.deepEqual(closed,[1])
  assert.equal(pool.bytes,2*bytes)
  b.release()
  assert.deepEqual(closed,[1,0,2])
  assert.equal(owner.textureBytes,17)
  assert.equal(pool.records.size,0)
})

test('an evicted decode cannot install into a newer request for the same source',async()=>{
  const owner={textureBytes:0},work:any[]=[]
  let closed=0
  const pool=new ImagePool(['a'],async()=>new Uint8Array(11),owner,
    ()=>new Promise(resolve=>work.push(()=>resolve({width:8,height:4,close(){closed++}}))))
  const a=pool.acquire([0])
  await new Promise(resolve=>setImmediate(resolve))
  a.release()
  const b=pool.acquire([0])
  await new Promise(resolve=>setImmediate(resolve))
  work[1]()
  await b.ready
  work[0]()
  await assert.rejects(a.ready,{name:'AbortError'})
  assert.equal(closed,1)
  assert.equal(pool.records.size,1)
  b.release()
  assert.equal(closed,2)
  assert.equal(owner.textureBytes,0)
})

test('one failing image does not invalidate another consumer of a good map',async()=>{
  let n=0
  const owner={textureBytes:0}
  const pool=new ImagePool([0,1],async i=>{
    if(i===1 && n++===0) throw new Error('decode')
    return new Uint8Array(4)
  },owner,async()=>({width:8,height:4,close(){}}))
  const a=pool.acquire([0,1]),b=pool.acquire([0])
  await assert.rejects(a.ready,/decode/)
  a.release()
  await b.ready
  const c=pool.acquire([1])
  await c.ready
  assert.equal(pool.transferred,8)
  b.release()
  c.release()
  assert.equal(owner.textureBytes,0)
})
