import { test } from 'node:test'
import assert from 'node:assert/strict'
import { backup, importFile, readPages } from '../src/state/backup.ts'
import { Shelf } from '../src/state/store.ts'
import { fresh, identifier } from '../src/state/session.ts'
import { readArchive } from '../src/state/validate.ts'
import { vec } from '../src/core/math.ts'

function photo(id:string,i:number) {
  return {id:identifier(),subject:'sea',text:'"潮"\n,]\n 🌊 '+i,alias:'',p:vec(),time:0,star:i%2===0,photo:id}
}

test('paged albums and older copies preserve all references while giving the copy new keys',async()=>{
  const w=fresh(1,'潮🌌')
  const ids=[identifier(),identifier(),identifier()]
  const raw=Object.fromEntries(ids.map((id,i)=>[id,'data:image/jpeg;base64,'+'AQAB'.repeat(335000+i)]))
  for(let i=0;i<133;i++) w.observations.push(photo(ids[i%3],i))
  for(let i=0;i<16387;i++) w.samples.push([3.4,-(1+i)/7,93,2])
  const before=structuredClone(w)
  const visits:string[]=[]
  const writing=backup(w,async id=>{visits.push(id);return raw[id]})
  w.observations.pop()
  w.observations[0].text=''
  w.samples[0][0]=91
  w.stock.a=100
  w.pose.p.x=5
  const file=await writing
  assert.equal(file.type,'application/json')
  assert.deepEqual(visits,ids)
  const json=await file.text()
  const data=JSON.parse(json)
  assert.deepEqual(data.world,before)
  assert.deepEqual(Object.keys(data.photos),ids)
  for(const id of ids) assert(data.photos[id]===raw[id])
  const legacy=new Blob([JSON.stringify({world:before,photos:raw})])
  const restored=[await readPages(file,1),await importFile(file,1),await importFile(legacy,1),await readPages(legacy,1,true),readArchive(json,1)]
  for(const {world,photos} of restored) {
    assert.notEqual(world.id,before.id)
    const remapped=world.observations.slice(0,3).map(n=>n.photo!)
    assert.equal(new Set(remapped).size,3)
    assert.equal(Object.keys(photos).length,3)
    for(const [i,key] of remapped.entries()) {
      assert(!ids.includes(key))
      const image=photos[key]
      assert((image instanceof Blob?await image.text():image)===raw[ids[i]])
    }
    world.id=before.id
    for(const [i,n] of world.observations.entries()) {
      assert.equal(n.photo,remapped[i%3])
      n.photo=ids[i%3]
    }
    assert.deepEqual(world,before)
  }
})

test('empty archives, malformed framing and photo failures never produce a partial import',async()=>{
  const w=fresh(0),id=identifier()
  const never=async()=>{throw new Error('missing')}
  const empty=await backup(w,never)
  const {world}=await readPages(empty,0)
  assert.deepEqual(world.samples,[])
  assert.deepEqual(world.observations,[])
  w.observations.push(photo(id,1))
  await assert.rejects(backup(w,never),/missing/)
  await assert.rejects(backup(w,async()=>'data:text/plain;base64,AABB'))
  const picture='data:image/png;base64,ABCD'
  const file=await backup(w,async()=>picture)
  await assert.rejects(readPages(file,1),/version/)
  const src=await file.text()
  for(const changed of [src.slice(0,-1),src+'junk',src.replace('ABCD','%'),
    src.replace('image/png','text/html'),src.replace(',"samples":[','"samples":['),
    src.replace(id,identifier()),src.replace(',"photos":{','"photos":{'),
    src.replace('"observations":[','"observations":[,'),
    src.replace('"'+id+'":"'+picture+'"','')]) {
    assert.notEqual(src,changed)
    await assert.rejects(readPages(new Blob([changed]),0))
  }
  await assert.rejects(readPages(new Blob([file,new Uint8Array([255])]),0))
})

test('saving another sighting beyond the old reader limit keeps the entire journal usable',async()=>{
  const shelf=new Shelf(0)
  const w=fresh(0,'潮流')
  for(let i=0;i<=30000;i++) w.observations.push({
    id:i.toString(16).padStart(32,'0'),p:vec(-12,-5,17),time:i,
    subject:'sea',alias:'沖 '+i,text:'海流',star:i%8===0,
  })
  const never=async()=>{throw Error('No pictures expected')}
  await shelf.save(w)
  const latest=await shelf.load(w.id)
  const file=await backup(latest,never)
  const {world}=await importFile(file,0)
  for(const restored of [latest,world]) {
    assert.equal(restored.observations.length,30001)
    for(const i of [0,63,64,29999,30000]) {
      assert.equal(restored.observations[i].id,w.observations[i].id)
      assert.equal(restored.observations[i].alias,'沖 '+i)
    }
  }
})

test('a duplicate across pages and a page wider than the writer are rejected',async()=>{
  const w=fresh(1)
  const never=async()=>{throw Error('No pictures expected')}
  for(let i=0;i<65;i++) w.observations.push({
    id:identifier(),p:vec(0,-5,6),time:i,subject:'sea',alias:'',text:'',star:false,
  })
  const raw=await (await backup(w,never)).text()
  const crossed=raw.replace(w.observations[64].id,w.observations[0].id)
  const wide=raw.replace('\n,{',',{')
  assert.equal(JSON.parse(wide).world.observations.length,65)
  for(const input of [crossed,wide]) await assert.rejects(importFile(new Blob([input]),1),/invalid/)
})
