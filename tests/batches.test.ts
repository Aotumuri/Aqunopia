import test from 'node:test'
import assert from 'node:assert/strict'
import { vec } from '../src/core/math.ts'
import { Mesh } from '../src/geometry/mesh.ts'
import { Batches } from '../src/render/batches.ts'
import type { Renderer } from '../src/render/renderer.ts'

test('receivers stay out of the shadow prefix across interleaving and growth',()=>{
  const rows:number[][]=[]
  let queries=0
  const r={
    eye:vec(),reach:120,sy:1,canvas:{height:720},
    visible:(p:{x:number})=>p.x>0,
    casts:()=>{ queries++;return true },
    mesh:()=>({dispose(){}}),
    batch:(_:unknown,a:Float32Array,count:number,casters:number)=>{
      if(count) rows.push([casters,...Array.from({length:count},(_,i)=>a[8*i+6])])
    },
  } as unknown as Renderer
  const stream=new Batches(r,{chip:()=>new Mesh().finish()})
  const chip={model:'chip',p:vec(1,0,1),size:.05,yaw:0,pitch:0,tone:1}
  for(let phase=0;phase<40;phase++) {
    stream.add({...chip,phase,castShadow:phase%2===1})
  }
  stream.add({...chip,p:vec(-1,0,1),phase:41,castShadow:false})
  stream.flush()
  assert.equal(queries,20)
  assert.equal(rows[0][0],20)
  assert.deepEqual(rows[0].slice(1,21),Array.from({length:20},(_,i)=>2*i+1))
  assert.deepEqual(rows[0].slice(1).sort((a,b)=>a-b),Array.from({length:40},(_,i)=>i))
  stream.add({...chip,phase:17,castShadow:false})
  stream.add({...chip,phase:21})
  stream.flush()
  assert.deepEqual(rows[1],[1,21,17])
  stream.dispose()
})
