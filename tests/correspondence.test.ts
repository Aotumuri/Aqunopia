import assert from 'node:assert/strict'
import { test } from 'node:test'
import { fresh, identifier } from '../src/state/session.ts'
import { sharedObservation } from '../src/state/validate.ts'
import { vec } from '../src/core/math.ts'

const {version,seed}=fresh(0,'海図 🌊')
const entry={id:identifier(),alias:'<em>島</em>',subject:'jack',text:'明日もここへ',star:true,time:4,p:vec(.12,-5,-7)}
const read=(note:unknown)=>sharedObservation(new Blob([JSON.stringify(note)]))

test('one shared record contains only the sender’s entry, seed and optional picture',async()=>{
  const extra={world:fresh(0,'違う海'),samples:[[1,2,3]],alterations:{a:3}}
  const plain={version,seed,entry:{...entry,...extra},...extra}
  const note=await read(plain)
  assert.deepEqual(note,{seed,entry:{...entry,photo:undefined},photo:undefined})
  const photo='data:image/jpeg;base64,AQAB'
  const image={...entry,photo:identifier()}
  assert.deepEqual(await read({...plain,entry:image,photo}),{entry:image,seed,photo})
  assert.deepEqual(note.entry.p,entry.p)
  assert.notEqual(note.entry.p,entry.p)
})

test('untrusted records must be a matching generation and self-contained',async()=>{
  const item={version,seed,entry}
  await assert.rejects(read({...item,version:version+1}),/version/)
  for(const patch of [
    {seed:''},{seed:' '+seed},{seed:'る'.repeat(97)},{seed:'か\u3099'}, {seed:'a\u0000b'},
    {entry:undefined},{entry:{...entry,text:'島'.repeat(8001)}},{entry:{...entry,p:vec(0,100,0)}},
    {entry:{...entry,photo:identifier()}},{photo:'data:image/jpeg;base64,AQAB'},
    {entry:{...entry,photo:identifier()},photo:'https://example.test/water.jpg'},
    {entry:{...entry,photo:identifier()},photo:'data:image/svg+xml;base64,AQAB'},
  ]) await assert.rejects(read({...item,...patch}))
  await assert.rejects(read({world:fresh(0),photos:{}}))
  await assert.rejects(sharedObservation(new Blob(['{'])))
  await assert.rejects(sharedObservation(new Blob([new Uint8Array(9*1024*1024)])),/invalid/)
})
