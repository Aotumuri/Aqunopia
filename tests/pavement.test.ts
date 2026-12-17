import { Mat, STRIDE, validate } from '../src/geometry/mesh.ts'
import { nodules } from '../src/geometry/nodules.ts'
import { ground } from '../src/world/ground.ts'
import { MAX_COORD, naturalBed, seedKey, TILE } from '../src/world/ocean.ts'
import { extent, pavement, panel, stoneReach } from '../src/world/pavement.ts'
import { terrain } from '../src/world/terrain.ts'
import { vec } from '../src/core/math.ts'
import { Shingle } from '../src/render/shingle.ts'
import type { Renderer } from '../src/render/renderer.ts'
import type { Batches,Instance } from '../src/render/batches.ts'
import { test } from 'node:test'
import assert from 'node:assert/strict'

test('concretions and fractured clasts have closed crowns and a low buried bank',()=>{
  for(const make of Object.values(nodules)) {
    let previous=Infinity
    for(let lod=0;lod<3;lod++) {
      const g=make(lod),v=g.vertices
      assert(validate(g) && g.indices.length<previous)
      previous=g.indices.length
      let high=-Infinity,low=Infinity,perimeter=false
      const edges=new Map<string,number>()
      for(let k=0;k<v.length;k+=STRIDE) {
        assert(Math.abs(Math.hypot(...v.subarray(k+3,k+6))-1)<.048)
        if(v[k+9]===Mat.silt) {
          assert(v[k+1]<.07)
          perimeter||=v[k+1]<0
        } else {
          assert.equal(v[k+9],Mat.nodule)
          high=Math.max(high,v[k+1])
          low=Math.min(low,v[k+1])
        }
      }
      assert(high>.19 && high<.461 && low<-.161)
      assert.equal(perimeter,lod!==2)
      // Merge the wrap, then require two incident faces at every
      // exposed edge. Only the deeply buried bottom can be open.
      function point(k:number) {
        return [0,1,2].map(i=>Math.round(v[k+i]*1e6)).join(',')
      }
      for(let k=0;k<g.indices.length;k+=3) for(let j=0;j<3;j++){
        const a=g.indices[k+j]*STRIDE,b=g.indices[k+(j+1)%3]*STRIDE
        if(v[a+9]!==Mat.nodule || Math.max(v[a+1],v[b+1])<0) continue
        const id=[point(a),point(b)].sort().join('/')
        edges.set(id,1+(edges.get(id)??0))
      }
      assert([...edges.values()].every(count=>count===2))
    }
  }
})

test('coarse and fine scatter agree at every visible location, including large negative tiles',()=>{
  let found=0,large=0,small=0
  const key=seedKey('Pebble')
  const half=MAX_COORD/TILE
  for(const [i,j] of [[-8,-12],[31,28],[half-1,-half],[-half,half-1],[1,-1]]) {
    const bed=(x:number,z:number)=>-499+.436*(x-i*TILE)-.214*(z-j*TILE)
    const floor=ground(bed),{vertices}=terrain(key,bed,i,j,0)
    const n=TILE/extent
    for(let a=0;a<n;a+=3) for(let b=0;b<n;b+=3) {
      const p=panel(vertices,i*n+a,j*n+b)
      assert.equal(p.u,extent*a)
      assert.equal(p.w,extent*b)
      const near=pavement(key,p,0)
      const token=(a:Instance)=>a.p.x+','+a.p.z
      const table=new Map(near.map(v=>[token(v),v]))
      assert.equal(near.length,table.size)
      const middle=pavement(key,p,1)
      const far=pavement(key,p,2)
      for(const item of [...middle,...far]) assert.deepEqual(item,table.get(token(item)))
      const midSet=new Set(middle.map(token)),farSet=new Set(far.map(token))
      for(const item of near) {
        const {x,y,z}=item.p
        assert(x>=p.x && x<p.x+extent && z>=p.z && z<p.z+extent)
        assert(Math.abs(floor(x,z)-y)<.000077)
        assert.equal(item.tone,Math.fround(item.tone))
        if(!midSet.has(token(item))) assert(stoneReach(item.size)<4)
        if(!farSet.has(token(item))) assert(stoneReach(item.size)<8)
        if(item.size>.153) large++
        if(item.size<.03) small++
        found++
      }
      assert.deepEqual(pavement(key,p,0,()=>true),[])
    }
  }
  assert(found>500 && large>10 && small>10)
})

test('scatter avoids the shelf and exposed steep terrain',()=>{
  for(const bed of [()=>-13,(x:number)=>-501+1.6*x]) {
    const {vertices}=terrain(712,bed,0,0,0)
    for(let i=0;i<16;i++) assert.deepEqual(pavement(712,panel(vertices,i,i),0),[])
  }
})

test('coarse chips survive tier changes, invisible tiles do not populate, removal releases panels',()=>{
  const seed=seedKey('Aqunopia'),bed=naturalBed(seed),floor=ground(bed)
  const layer=new Shingle(),tiles=new Map<string,{floor:Float32Array}>()
  const eye=vec(1289.21,0,-920.664)
  eye.y=floor(eye.x,eye.z)+.6
  let seen=false
  const r={eye,visible:()=>seen} as unknown as Renderer
  const items:Instance[]=[]
  const groups={add:(v:Instance)=>items.push(v)} as unknown as Batches
  const update=(fine=true)=>{
    items.length=0
    layer.draw(r,seed,tiles,groups,fine)
    assert(layer.patches.size<=289)
    return [...items]
  }
  assert.equal(update().length,0)
  const x=Math.floor(eye.x/TILE),z=Math.floor(eye.z/TILE)
  for(let i=x-1;i<=x+1;i++) for(let j=z-1;j<=z+1;j++)
    tiles.set(i+','+j,{floor:terrain(seed,bed,i,j,0).vertices})
  assert.equal(update().length,0)
  assert.equal(layer.tiles,0)
  seen=true
  const first=update()
  const count=layer.tiles
  assert(first.length>10)
  assert.deepEqual(update(),first)
  assert.equal(layer.tiles,count)
  const reduced=update(false)
  assert(reduced.length>0 && reduced.length<first.length)
  assert.deepEqual(update(),first)
  eye.x+=237
  assert.equal(update().length,0)
  assert.equal(layer.patches.size,0)
  eye.x-=237
  assert.deepEqual(update(),first)
  layer.clear()
  assert.equal(layer.patches.size,0)
  assert.deepEqual(update(),first)
})
