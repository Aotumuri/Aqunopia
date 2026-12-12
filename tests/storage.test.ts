import { test } from 'node:test'
import assert from 'node:assert/strict'
import { vec } from '../src/core/math.ts'
import { fresh, identifier } from '../src/state/session.ts'
import { readArchive, readSession } from '../src/state/validate.ts'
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
  const data = await shelf.archive(world)
  const archive = readArchive(JSON.stringify(data),1)
  assert.notEqual(archive.world.id,world.id)
  const key = archive.world.observations[0].photo!
  assert.notEqual(photo,key)
  assert.equal(archive.photos[key],data.photos[photo])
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
