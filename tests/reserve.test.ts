import test from 'node:test'
import assert from 'node:assert/strict'
import { fresh } from '../src/state/session.ts'
import { reserve, Revisions } from '../src/state/reserve.ts'
import { Shelf } from '../src/state/store.ts'

// Separate the read event from the commit. The browser integration
// covers three-store atomicity, closing tabs and actual photo bytes.
function transaction() {
  const events=new EventTarget()
  const reads: {id:string,onsuccess?:()=>void,result?:{revision?:string}}[]=[]
  const slots={
    get(id:string) {
      const read={id}
      reads.push(read)
      return read
    },
  }
  let aborted=false
  const tx=Object.assign(events,{objectStore:()=>slots,abort(){aborted=true}})
  return {
    tx:tx as unknown as IDBTransaction,
    answer(id:string,revision?:string,missing=false) {
      const read=reads.shift()!
      assert.equal(read.id,id)
      if(!missing) read.result={revision}
      read.onsuccess!()
    },
    finish(){
      assert.equal(reads.length,0)
      tx.dispatchEvent(new Event(aborted?'abort':'complete'))
      return !aborted
    },
  }
}

test('a failed copy leaves the old identity and a queued save follows the committed copy',()=>{
  const changes=new Revisions(),w=fresh(0),original=w.id
  changes.load(w,{id:original},original)
  const fail=transaction()
  changes.write(fail.tx,w,()=>{throw Error('quota')})
  fail.answer(original,'another tab')
  assert.equal(fail.finish(),false)
  assert.equal(w.id,original)
  const a=transaction(),b=transaction()
  let fork='',stamp=''
  changes.write(a.tx,w,(id,revision)=>{fork=id;stamp=revision})
  changes.write(b.tx,w,id=>assert.equal(id,fork))
  a.answer(original,'another tab')
  assert.equal(w.id,original)
  assert(a.finish())
  assert.notEqual(fork,original)
  assert.equal(w.id,fork)
  b.answer(original,'another tab')
  b.answer(fork,stamp)
  assert(b.finish())
  assert.equal(w.id,fork)
})

test('deletion stops when the selected slot changes and missing differs from unversioned',()=>{
  const changes=new Revisions(),w=fresh(1)
  const a=transaction()
  changes.load(w,{id:w.id},w.id)
  changes.protect(a.tx,w)
  a.answer(w.id,'other')
  assert(!a.finish())
  const b=transaction()
  changes.protect(b.tx,w)
  b.answer(w.id,undefined,true)
  assert(!b.finish())
  const c=transaction()
  changes.protect(c.tx,w)
  c.answer(w.id)
  assert(c.finish())
})

test('an unavailable lock provider falls back to the database revision',async()=>{
  const failed={request:async()=>{throw Error('denied')}} as unknown as LockManager
  assert.equal(await reserve(0,'slot',failed),undefined)
})

test('temporary storage follows the last successful save even when two seeds are identical',async()=>{
  const shelf=new Shelf(1)
  const first=fresh(1),second=fresh(1)
  await shelf.save(first)
  await shelf.save(second)
  first.time=90
  await shelf.save(first)
  assert.deepEqual((await shelf.list()).map(s=>s.id),[first.id,second.id])
})
