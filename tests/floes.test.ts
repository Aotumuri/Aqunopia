import { test } from 'node:test'
import assert from 'node:assert/strict'
import { cross, dot, look, offset as move, vec } from '../src/core/math.ts'
import { Mat, STRIDE, validate } from '../src/geometry/mesh.ts'
import { tilePlan } from '../src/render/stream.ts'
import { iceVisible } from '../src/render/horizon.ts'
import { floes } from '../src/world/pack.ts'
import { generate } from '../src/world/baker.ts'
import { naturalBed, OFFICIAL, seedKey, TILE } from '../src/world/ocean.ts'

const seed=seedKey(OFFICIAL)
test('the cold ceiling clears the surface limit across tiers and never follows the camera',()=>{
  const a=floes(seed,8,-2,0)!
  assert.equal(floes(seed,0,-1,0),undefined)
  for(const lod of [0,1,2]) {
    const g=floes(seed,8,-2,lod)!
    assert(validate(g))
    assert(lod===0 || g.indices.length<a.indices.length)
    const v=g.vertices
    for(let i=0;i<v.length;i+=STRIDE) {
      assert(v[i+1]>=-.29 && v[i+1]<=.017)
      assert(Math.abs(v[i]-TILE*.5)<TILE*.5+15)
      assert(Math.abs(v[i+2]-TILE*.5)<TILE*.5+15)
      assert.equal(v[i+9],Mat.pack)
    }
  }
  assert.deepEqual(floes(seed,8,-2,0),a)
})

test('worker and resident tiles carry the same cover and omit it in deep water',()=>{
  const bed=naturalBed(seed)
  function request(y:number) {
    const job=tilePlan(vec(273,y,-54),look(.51),156).find(x=>x.key==='8,-2')!
    return generate(seed,bed,job)
  }
  const high=request(-13),low=request(-185)
  assert.deepEqual(high.ice,floes(seed,8,-2,0))
  assert.equal(low.ice,undefined)
  assert.deepEqual(high.data,low.data)
})

test('reject the ceiling below the horizon without losing any visible vertex',()=>{
  const g=floes(seed,8,-2,0)!
  const v=g.vertices
  let misses=0,hits=0
  const sx=1.203,sy=.637
  for(const level of [0,.75]) for(let i=0;i<116;i++) {
    const yaw=i*2.398
    const f=look(yaw,1.51*Math.sin(i*5.163)),r=look(yaw+Math.PI/2),u=cross(r,f)
    const offset=vec(-16+46*Math.sin(i),.58+29*(1.+Math.sin(i*4)),-16+31*Math.cos(i))
    if(iceVisible(offset,level,f,r,u,sx,sy)) { hits++;continue }
    misses++
    for(let j=0;j<v.length;j+=STRIDE) {
      const p=move(offset,v[j],v[j+1]+level,v[j+2])
      const z=dot(p,f)
      if(z<=.052 || Math.abs(dot(p,r))>=sx*z || Math.abs(dot(p,u))>=sy*z) continue
      assert(dot(p,p)>99*99)
    }
  }
  assert(misses>50 && hits>50)
})
