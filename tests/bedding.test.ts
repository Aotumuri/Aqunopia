import assert from 'node:assert/strict'
import { test } from 'node:test'
import { STRIDE, validate, type Geometry } from '../src/geometry/mesh.ts'
import { Bedforms, bedding } from '../src/render/bedding.ts'
import type { Renderer } from '../src/render/renderer.ts'
import { vec } from '../src/core/math.ts'
import { ground } from '../src/world/ground.ts'
import { naturalBed } from '../src/world/ocean.ts'
import { terrain } from '../src/world/terrain.ts'

test('refined shelf inherits the same diagonal and crosses the origin and remote seams',()=>{
  const seed=8172
  const bed=naturalBed(seed),floor=ground(bed)
  const tile=(i:number,j:number)=>bedding(terrain(seed,bed,i,j,0,4))
  for(const [x,z] of [[-1,-1],[0,0],[511,-512],[1_659_773_119,-12_653_812]]) {
    const g=tile(x,z),east=tile(x+1,z),south=tile(x,z+1)
    assert(validate(g) && !g.castShadow)
    const n=Math.sqrt(g.vertices.length/STRIDE)-1
    function sample(a:Geometry,i:number,j:number) {
      const k=(i+(n+1)*j)*STRIDE
      return [a.vertices[k+1],...a.vertices.slice(k+3,k+STRIDE)]
    }
    for(let i=0;i<=n;i++) {
      assert.deepEqual(sample(g,n,i),sample(east,0,i))
      assert.deepEqual(sample(g,i,n),sample(south,i,0))
    }
    for(let k=0;k<g.vertices.length;k+=STRIDE) {
      const [u,y,v]=g.vertices.subarray(k,k+3)
      assert(Math.abs(y-floor(x*4+u,z*4+v))<.00011)
      assert.equal(g.vertices[k+12],1)
    }
  }
})

test('ground detail uploads only inside its range and recycles across tile changes',()=>{
  let visible=false,alive=0,draws=0
  const r={eye:vec(2,-18,2),visible:()=>visible,draw:()=>draws++,
    mesh:(g:Geometry)=>{
      assert(validate(g))
      alive++
      return {dispose(){alive--}}
    }} as unknown as Renderer
  const layer=new Bedforms()
  function update(x:number,y:number) {
    r.eye=vec(x,y,2)
    layer.draw(r,7,()=>-24)
    assert.equal(layer.patches.size,9)
    assert(alive>=0 && alive<=9)
  }
  update(2,-22)
  assert.equal(alive,0)
  visible=true
  update(2,-18)
  assert.equal(alive,0)
  update(2,-23)
  assert(alive>0 && draws===alive)
  const uploaded=layer.tiles
  update(2,-23)
  assert.equal(layer.tiles,uploaded)
  for(const x of [-.1,-4.1,-37.2,8.1,97.2,1.9]) update(x,-21)
  assert(layer.tiles>uploaded)
  layer.dispose()
  layer.dispose()
  assert.equal(alive,0)
  assert.equal(layer.patches.size,0)
})
