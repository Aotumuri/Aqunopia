import assert from 'node:assert/strict'
import { test } from 'node:test'
import { vec } from '../src/core/math.ts'
import { GENERATION } from '../src/world/ocean.ts'
import { invitation, readLink, share } from '../src/state/share.ts'
import { opening, resolveWorld } from '../src/state/open.ts'
import { Shelf } from '../src/state/store.ts'
import { fresh } from '../src/state/session.ts'

const name='氷 # + &% 𩸽'
const point=vec(68.59,-7.5,-2.54)
const web=share('https://example.test/ocean/?private=1#discard',name,point)
const hash=new URL(web).hash

test('portable and hosted invitations carry the same seed, generation and position',()=>{
  assert.equal(share('https://visitor:placeholder@example.test/ocean/',name,point),web)
  assert(!web.includes('private') && !web.includes('discard'))
  for(const value of [hash,web,'  '+hash+'\n',web.replace('https:','http:')]) {
    assert.deepEqual(invitation(value),{seed:name,target:point})
  }
  assert.deepEqual(invitation(share(web,name)),{seed:name,target:null})
  assert.equal(invitation('#v='+GENERATION+'&seed=か%E3%82%99').seed,'が')
})

test('ambiguous, incomplete and malformed fragments never pick another ocean',()=>{
  for(const key of ['v','s%65ed','x','y','z']) {
    assert.throws(()=>readLink(hash+'&'+key+'=1'))
    assert.throws(()=>invitation(web+'&'+key+'=1'))
  }
  for(const value of [hash.replace('v='+GENERATION,'v=-1'),hash.replace('x=68.59','x= '),
    hash.replace('z=-2.54','z=1e200'),hash.replace('y=-7.50','y=2'),hash.replace('&z=-2.54',''),
    '#v='+GENERATION+'&seed=%c0%af','#v='+GENERATION+'&seed=a%2','#v='+GENERATION+'&seed=a%00b'])
    assert.throws(()=>invitation(value))
  for(const value of ['','#','https://example.test/','http:foo'+hash,'file:///ocean/'+hash,
    'https://name@example.test/'+hash,'data:text/plain,hello'+hash,'test'+hash])
    assert.throws(()=>invitation(value))
})

test('acceptance prioritizes the active dive, preserves every pose and changes only its target',async()=>{
  const shelf=new Shelf(0)
  const a=fresh(0,name),b=fresh(0,name),c=fresh(0,'島')
  a.pose.p.x=17
  a.samples.push([1,-7,2,1])
  b.pose.p.z=12
  for(const w of [a,b,c]) await shelf.save(w)
  a.time=22
  const before=structuredClone(a)
  const link=invitation(hash)
  const active=await resolveWorld(shelf,link,a)
  assert.equal(active,a)
  assert.deepEqual(active,{...before,target:point})
  assert.notEqual(link.target,active.target)
  assert.deepEqual(await resolveWorld(shelf,invitation(share(web,name)),a),active)
  assert.deepEqual(await resolveWorld(shelf,link,c),{...b,target:point})
  assert.deepEqual(await shelf.load(b.id),b)
  assert.equal((await shelf.load(a.id)).target,null)
  assert.equal(c.target,null)
  const {world}=await opening(shelf,hash)
  assert.deepEqual(world,{...b,target:point})
})

test('an unavailable save warns on startup, and a pasted link cannot overwrite that save',async()=>{
  const shelf=new Shelf(0)
  const w=fresh(0,name)
  w.version=GENERATION+1
  await shelf.save(w)
  await assert.rejects(resolveWorld(shelf,invitation(hash),fresh(0,'砂')),/version/)
  const {world,warning}=await opening(shelf,hash)
  assert.equal(warning,'version')
  assert.notEqual(world.id,w.id)
  assert.deepEqual(world.pose,fresh(0).pose)
  assert.deepEqual(world.target,point)
  assert.equal(shelf.fallback.get(w.id)?.version,w.version)
})
