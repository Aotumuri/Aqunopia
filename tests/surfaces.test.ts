import { test } from 'node:test'
import { registerHooks } from 'node:module'
import { pathToFileURL } from 'node:url'
import assert from 'node:assert/strict'
import { aliases } from '../tools/libraries.mjs'

const hooks=registerHooks({
  resolve(specifier,context,next) {
    if(specifier==='three') return {url:pathToFileURL(aliases.three).href,shortCircuit:true}
    return next(specifier,context)
  },
})
const {Surfaces}=await import('../src/render/surfaces.mjs')
const {RedFormat,RGFormat,RGBAFormat}=await import('three')
hooks.deregister()

function create() {
  const u:any={}
  const owner={frame:1,failures:0,pending:0,textureBytes:24}
  let closed=0,requests=0
  const read=async(i:number)=>{requests++;return new Uint8Array(i+1)}
  const decode=async()=>({width:1024,height:1024,close(){closed++}})
  const set=new Surfaces(u,[0,1,2],read,owner,decode)
  return {set,u,owner,decode,get requests(){return requests},get closed(){return closed}}
}

test('all instances share the same maps until eviction',async()=>{
  const f=create(),{set,u,owner}=f
  const first=set.use(1)
  set.use(2)
  assert.equal(owner.pending,1)
  assert.equal(u.uWear.value,0)
  await first
  assert.equal(u.uWearColor.value.colorSpace,'srgb')
  assert.equal(u.uWearNormal.value.colorSpace,'')
  assert.equal(u.uWearRough.value.flipY,false)
  assert.equal(u.uWear.value,1)
  assert.equal(owner.textureBytes,24+set.bytes)
  assert.equal(u.uWearColor.value.format,RGBAFormat)
  assert.equal(u.uWearNormal.value.format,RGFormat)
  assert.equal(u.uWearRough.value.format,RedFormat)
  const storage=[4,2,1].reduce((bytes,c)=>bytes+Math.ceil(1024**2*c*4/3),0)
  assert.equal(set.bytes,storage)
  set.use(100)
  set.expire(400)
  assert.equal(f.requests,3)
  assert.equal(set.transferred,6)
  assert.equal(f.closed,0)
  set.expire(401)
  assert.equal(f.closed,3)
  assert.equal(owner.textureBytes,24)
  assert.equal(u.uWear.value,0)
  assert.equal(u.uWearColor.value,null)
  assert.equal(u.uWearNormal.value,null)
  assert.equal(u.uWearRough.value,null)
})

test('a different substrate can arrive and expire independently',async()=>{
  const f=create(),{set,owner,u}=f
  const stone=new Surfaces(u,[3,4,5],set.read,owner,f.decode,'uStone')
  await Promise.all([set.use(1),stone.use(99)])
  assert.equal(owner.pending,0)
  assert.equal(owner.textureBytes,set.bytes+stone.bytes+24)
  assert.equal(u.uStoneColor.value.colorSpace,'srgb')
  assert.equal(u.uStoneNormal.value.colorSpace,'')
  assert.equal(u.uStoneRough.value.flipY,false)
  assert.equal(u.uStoneNormal.value.format,RGFormat)
  assert.equal(u.uStoneRough.value.format,RedFormat)
  assert.equal(stone.bytes,set.bytes)
  assert.equal(stone.transferred,15)
  set.expire(302)
  stone.expire(302)
  assert.equal(u.uWearColor.value,null)
  assert.equal(u.uStone.value,1)
  assert.equal(f.closed,3)
  stone.expire(400)
  assert.equal(u.uStone.value,0)
  assert.equal(u.uStoneColor.value,null)
  assert.equal(owner.textureBytes,24)
  assert.equal(f.closed,6)
})

test('reset during decode cannot resurrect a superseded set',async()=>{
  const f=create(),{set,owner}=f
  const gate=Promise.withResolvers<void>()
  set.decode=async()=>{await gate.promise;return f.decode()}
  const pending=set.use(1)
  await Promise.resolve()
  set.release()
  set.decode=f.decode
  await set.use(2)
  gate.resolve()
  await pending
  assert.equal(owner.pending,0)
  assert.equal(owner.failures,0)
  assert.equal(f.closed,3)
  assert.equal(f.u.uWear.value,1)
  assert.equal(owner.textureBytes,set.bytes+24)
  set.release()
  assert.equal(f.closed,6)
  assert.equal(owner.textureBytes,24)
})

test('partial failure falls back, closes the other maps and retries after a cooldown',async()=>{
  const f=create(),{set,owner}=f
  set.decode=async(data:Uint8Array)=>{
    if(data.length===2) throw new Error('Truncated image')
    return f.decode()
  }
  await set.use(1)
  assert.equal(owner.failures,1)
  assert.equal(owner.pending,0)
  assert.equal(owner.textureBytes,24)
  assert.equal(f.u.uWear.value,0)
  assert.equal(f.closed,2)
  set.decode=f.decode
  await set.use(240)
  assert.equal(f.requests,3)
  await set.use(241)
  assert.equal(f.requests,6)
  assert.equal(f.u.uWear.value,1)
  set.release()
  assert.equal(f.closed,5)
})

test('platelet depth channels use linear data and expire as a single texture',async()=>{
  const f=create(),{owner,u}=f
  const field=new Surfaces(u,[0],f.set.read,owner,f.decode,'uFrazil',['Data'])
  await field.use(3)
  assert.equal(f.requests,1)
  assert.equal(u.uFrazilData.value.colorSpace,'')
  assert.equal(u.uFrazil.value,1)
  assert.equal(field.transferred,1)
  assert.equal(owner.textureBytes,24+field.bytes)
  field.expire(304)
  assert.equal(f.closed,1)
  assert.equal(u.uFrazil.value,0)
  assert.equal(u.uFrazilData.value,null)
  assert.equal(owner.textureBytes,24)
})

test('the warm shelf pairs sRGB color with a linear slope and roughness field',async()=>{
  const f=create(),{owner,u}=f
  const shelf=new Surfaces(u,[3,4],f.set.read,owner,f.decode,'uShore',['Color','Relief'])
  await shelf.use(1)
  assert.equal(owner.pending,0)
  assert.equal(f.requests,2)
  assert.equal(u.uShoreColor.value.colorSpace,'srgb')
  assert.equal(u.uShoreRelief.value.colorSpace,'')
  assert.equal(u.uShoreRelief.value.flipY,false)
  assert.equal(u.uShoreRelief.value.format,RGBAFormat)
  assert.equal(shelf.transferred,9)
  assert.equal(shelf.bytes,2*Math.ceil(1024**2*4*4/3))
  shelf.expire(301)
  assert.equal(f.closed,0)
  shelf.expire(302)
  assert.equal(u.uShoreColor.value,null)
  assert.equal(u.uShoreRelief.value,null)
  assert.equal(u.uShore.value,0)
  assert.equal(f.closed,2)
  assert.equal(owner.textureBytes,24)
})

test('a late detail set appears smoothly in simulation time and restarts cleanly',async()=>{
  const {set,u}=create()
  const visible=(t:number)=>{set.present(t);return u.uWear.value}
  assert.equal(visible(1),0)
  await set.use(2)
  assert.equal(visible(1.5),0)
  assert(Math.abs(visible(1.62)-.5)<1e-8)
  assert(Math.abs(visible(1.62)-.5)<1e-8)
  assert.equal(visible(1.75),1)
  assert.equal(visible(4),1)
  set.release()
  assert.equal(visible(6),0)
  await set.use(8)
  assert.equal(visible(6),1)
  assert.equal(visible(6.01),1)
  set.expire(310)
  await set.use(311)
  assert.equal(visible(7),1)
  set.release()
  assert.equal(visible(2),0)
  await set.use(1)
  assert.equal(visible(2.2),0)
  assert.equal(visible(1),1)
})
