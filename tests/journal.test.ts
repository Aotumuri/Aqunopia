import assert from 'node:assert/strict'
import test from 'node:test'
import type { Entry } from '../src/state/session.ts'
import { collected } from '../src/ui/journal.ts'
import { reading } from '../src/ui/sighting.ts'

const first:Entry={id:'a',p:{x:-.01,y:-6.54,z:2.51},subject:'tang',
  time:3661.7,alias:'青',text:'波の環',star:true,photo:'a'}
const latest:Entry={...first,id:'b',alias:'北',text:'A small wave',star:false}
const other:Entry={...first,id:'c',alias:'流れ',text:'',subject:'clown',photo:undefined}
const items=[first,other,latest]
const name=(e:Entry)=>e.subject==='tang'?'Blue tang':'Clownfish'

test('a field reading follows the sea level at the saved instant and keeps signed coordinates',()=>{
  assert.deepEqual(reading(first),{clock:'01:01:01',depth:'6.5 m',position:'0.0  /  -6.5  /  2.5'})
  assert.equal(reading({...first,time:2.8e6}).depth,'7.0 m')
  assert.equal(reading({...first,time:360000.6}).clock,'100:00:00')
})

test('the field guide uses the most recent matching record and keeps a specific old note discoverable',()=>{
  assert.deepEqual(collected(items,'catalogue','',name),[other,latest])
  assert.deepEqual(collected(items,'catalogue','  波の環 ',name),[first])
  assert.deepEqual(collected(items,'catalogue','BLUE',name),[latest])
  assert.deepEqual(collected(items,'notes','青',name),[first])
  assert.deepEqual(collected(items,'notes','WAVE',name),[latest])
  assert.deepEqual(collected(items,'stars','',name),[first,other])
  assert.deepEqual(collected(items,'photos','',name),[first,latest])
  assert.deepEqual(items,[first,other,latest])
})

test('a blank page request shares the original log without formatting each observation',()=>{
  assert.equal(collected(items,'notes','  ',()=>assert.fail('unnecessary lookup')),items)
})
