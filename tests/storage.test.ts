import { test } from 'node:test'
import assert from 'node:assert/strict'
import { vec } from '../src/core/math.ts'
import { fresh, identifier } from '../src/state/session.ts'
import { readArchive, readSession } from '../src/state/validate.ts'
import { backup, importFile } from '../src/state/backup.ts'
import { Shelf } from '../src/state/store.ts'
import { readLink, share } from '../src/state/share.ts'

test('backup retains content and allocates distinct photo and slot identities', async () => {
  const shelf = new Shelf(1)
  const world = fresh(1,'潮 + ☀')
  world.pose.p = vec(24,-15,371)
  world.samples.push([1,-4,3,1])
  world.stock['a#5'] = 332
  world.alterations['abc'] = 11
  const photo = identifier()
  world.observations.push({id:identifier(),photo,subject:'jack',p:world.pose.p,time:25,
    star:true,alias:'流星',text:'One, then four.'})
  await shelf.save(world,{[photo]:'data:image/png;base64,AAAA'})
  const file=await backup(world,id=>shelf.photo(id))
  const archive=await importFile(file,1)
  assert.notEqual(archive.world.id,world.id)
  const key = archive.world.observations[0].photo!
  assert.notEqual(photo,key)
  await shelf.save(archive.world,archive.photos)
  assert.equal(await shelf.photo(key),await shelf.photo(photo))
  archive.world.id = world.id
  archive.world.observations[0].photo = photo
  assert.deepEqual(archive.world,world)
  world.pose.p.y = -38
  assert.equal((await shelf.load(world.id)).pose.p.y,-15)
})

test('incompatible, non-finite and unsafe data do not enter simulation', () => {
  const w = fresh(1)
  for (const bad of [{version:900},{edition:2},{stock:{constructor:23}},{format:'0'},
    {time:-1},{pose:{...w.pose,speed:NaN}},{samples:[[4,2,3,1]]},{observations:[{}]}])
    assert.throws(()=>readSession({...w,...bad},1))
  const key = identifier()
  const note = {id:identifier(),photo:key,subject:'sea',alias:'',p:vec(),time:0,text:'',star:false}
  const archive = {world:{...w,observations:[note]},photos:{[key]:'data:text/html,Hello'}}
  assert.throws(()=>readArchive(JSON.stringify(archive),1))
})

test('links preserve literal text and carry only a destination, never a current pose', () => {
  const name = '潮+ = &?🪸'
  const url = new URL(share('https://example.org/reef/?a=2#old',name,vec(32,-10,2)))
  assert.equal(url.search,'')
  const result = readLink(url.hash)!
  assert.deepEqual(result,{seed:name,target:vec(32,-10,2)})
  assert.notDeepEqual(result.target,fresh(1,result.seed).pose.p)
  assert.throws(()=>readLink('#v=1&seed=ok&x=3'))
  assert.throws(()=>readLink('#v=1&seed=ok&x=2&y=Infinity&z=1'))
  assert.throws(()=>readLink('#v=42&seed=abc'))
})

function photographed(key=identifier()) {
  return {id:identifier(),subject:'sea',photo:key,p:vec(),time:5,alias:'',text:'foam',star:false}
}

test('removing one entry protects shared photos across entries and worlds',async()=>{
  const shelf=new Shelf(0),a=fresh(0),b=fresh(0)
  const e=photographed(),f=photographed(e.photo)
  a.observations.push(e,f)
  b.observations.push(photographed(e.photo))
  const data='data:image/jpeg;base64,AAAB'
  assert.equal(await shelf.save(a,{[e.photo]:data}),false)
  await shelf.save(b)
  await shelf.forget(a,e)
  assert.deepEqual((await shelf.load(a.id)).observations.map(n=>n.id),[f.id])
  assert.equal(await shelf.photo(e.photo),data)
  await shelf.remove(b)
  assert.equal(await shelf.photo(e.photo),data)
  await shelf.forget(a,f)
  assert.equal(shelf.pending.size,0)
  await assert.rejects(shelf.photo(e.photo))
})

test('an overlapping save respects the new list and a failed edit preserves the old one',async()=>{
  const shelf=new Shelf(0),world=fresh(0)
  const first=photographed(),last=photographed()
  world.observations.push(first,last)
  const image='data:image/png;base64,AAAB'
  await shelf.save(world,{[first.photo]:image,[last.photo]:image})
  const removing=shelf.forget(world,first)
  last.text='revised while writing'
  await Promise.all([removing,shelf.save(world)])
  const entries=(await shelf.load(world.id)).observations
  assert.equal(entries.length,1)
  assert.equal(entries[0].text,last.text)
  shelf.db={transaction(){throw new Error('quota')}} as unknown as IDBDatabase
  await assert.rejects(shelf.forget(world,last),/quota/)
  assert.deepEqual(world.observations,[last])
  assert.equal(await shelf.photo(last.photo),image)
  const other=photographed(),copy=fresh(0)
  copy.observations.push(other)
  await assert.rejects(shelf.save(copy,{[other.photo]:image}),/quota/)
  assert(!shelf.pending.has(other.photo))
})
