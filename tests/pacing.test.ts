import test from 'node:test'
import assert from 'node:assert/strict'
import { FrameQueue } from '../src/render/pacing.ts'

function fixture() {
  let status:number=0x911b,waits=0,enabled=true
  const active=new Set<WebGLSync>()
  const queue=new FrameQueue({
    TIMEOUT_EXPIRED:0x911b,WAIT_FAILED:0x911d,SYNC_GPU_COMMANDS_COMPLETE:0x9117,
    fenceSync(condition,flags) {
      assert.equal(condition,0x9117)
      assert.equal(flags,0)
      if(!enabled) return null
      const s={}
      active.add(s)
      return s
    },
    clientWaitSync(s,flags,timeout) {
      waits++
      assert.equal(s,[...active][0])
      assert.equal(flags,0)
      assert.equal(timeout,0)
      return status
    },
    deleteSync(s) { assert(s && active.delete(s)) },
  })
  for(let i=0;i<3;i++) {
    assert.equal(queue.begin(8),8)
    queue.submitted()
  }
  return {queue,active,waits:()=>waits,result:(v:number)=>status=v,fail:()=>enabled=false}
}

test('the ocean lets a full graphics queue drain without blocking input or forgetting elapsed time',()=>{
  const {queue,active,waits,result}=fixture()
  assert.equal(waits(),0)
  assert.equal(queue.begin(11),undefined)
  assert.equal(queue.begin(14),undefined)
  assert(queue.held)
  result(0x911a)
  assert.equal(queue.begin(8),33)
  assert(!queue.held)
  queue.submitted()
  assert.equal(active.size,3)
  queue.reset()
  assert.equal(active.size,0)
  assert.equal(queue.begin(0),0)
})

test('even an unresponsive fence cannot starve adaptive quality or accumulate unbounded objects',()=>{
  const {queue,active}=fixture()
  for(let i=0;i<8;i++) {
    assert.equal(queue.begin(110),undefined)
    assert.equal(queue.begin(110),220)
    queue.submitted()
    assert.equal(active.size,3)
  }
  assert.equal(queue.begin(80),undefined)
  queue.reset()
  assert.equal(queue.begin(17),17)
})

test('a missing or failed fence falls back to drawing without synchronization',()=>{
  for(const cause of ['create','wait']) {
    const {queue,active,fail,result}=fixture()
    if(cause==='create') { result(0x911a); fail() }
    else result(0x911d)
    for(let i=0;i<6;i++) {
      assert.equal(queue.begin(9),9)
      queue.submitted()
      assert.equal(active.size,0)
    }
  }
})
