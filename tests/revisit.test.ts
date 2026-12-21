import assert from 'node:assert/strict'
import { test } from 'node:test'
import { Revisit } from '../src/render/revisit.mjs'

function shelf(limit=170) {
  const gone:number[]=[],bitmap={bytes:60}
  const stock=new Revisit((record:{id:number})=>gone.push(record.id),limit)
  stock.begin(0,0)
  stock.begin(.1,1)
  function item(id:number,texture=bitmap){
    return {id,kind:'rigid',objects:[],assets:{meshBytes:21,textureBytes:5},
      lease:{storage:[texture]},group:{stride:6,capacity:4}}
  }
  return {stock,gone,item}
}

test('the retained budget charges buffers per model and sources once',()=>{
  const {stock,gone,item}=shelf()
  const a=item(9),b=item(23)
  assert(stock.keep(a) && stock.keep(b))
  assert.equal(stock.bytes,160)
  assert(!stock.keep(item(51,{bytes:140})))
  assert.deepEqual(gone,[])
  assert.equal(stock.take(b.id,'rigid'),b)
  assert.equal(stock.bytes,110)
  assert(stock.keep(b))
  assert(stock.keep(item(31)))
  assert.deepEqual(gone,[9])
  assert.equal(stock.bytes,160)
  assert.equal(stock.take(23,'rigid'),b)
  assert(stock.keep(item(41,{bytes:14})))
  assert.deepEqual(gone,[9,31])
  assert.equal(stock.bytes,64)
  stock.clear()
  assert.deepEqual(gone,[9,31,41])
  assert.equal(stock.bytes,0)
  assert.equal(stock.sources.size,0)
})

test('a changing layer cannot inherit a retired batch or delay a pending read',()=>{
  const {stock,gone,item}=shelf()
  const a=item(9)
  for(const change of [{kind:'flow'},{objects:[{}]},{paired:true},{lease:undefined},{assets:null}])
    assert(!stock.keep({...a,...change}))
  assert(stock.keep(a))
  assert(!stock.take(9,'single'))
  assert(stock.keep(item(14)))
  assert(!stock.take(14,'rigid',true))
  assert.deepEqual(gone,[9,14])
  assert.equal(stock.bytes,0)
})

test('an advancing, reversing, frozen or very fast clock bounds retention',()=>{
  for(const [time,frame] of [[20.1,2301],[0,2],[.1,302],[10,2402]]){
    const {stock,gone,item}=shelf()
    assert(stock.keep(item(8)))
    if(time>0){
      stock.begin(Math.min(time,19.99),frame-1)
      assert.equal(stock.bytes,110)
    }
    stock.begin(time,frame)
    assert.deepEqual(gone,[8])
    assert.equal(stock.bytes,0)
    if(time<=.1)assert(!stock.keep(item(15)))
  }
})

test('expiry follows the last retirement and preserves a younger neighbour',()=>{
  const {stock,gone,item}=shelf()
  const a=item(10),b=item(11)
  stock.keep(a)
  stock.begin(3,4)
  stock.keep(b)
  assert.equal(stock.take(10,'rigid'),a)
  stock.begin(5,6)
  stock.keep(a)
  stock.begin(23,124)
  assert.deepEqual(gone,[11])
  assert.equal(stock.take(10,'rigid'),a)
  assert.equal(stock.bytes,0)
})
