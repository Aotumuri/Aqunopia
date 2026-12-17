import { test } from 'node:test'
import assert from 'node:assert/strict'
import { registerHooks } from 'node:module'
import { pathToFileURL } from 'node:url'
import { aliases } from '../tools/libraries.mjs'
import { discharge, pressure, spring } from '../src/world/springs.ts'
import { current } from '../src/world/ocean.ts'
import { distance, vec } from '../src/core/math.ts'

const hooks=registerHooks({
  resolve(key,context,next) {
    if(Object.hasOwn(aliases,key)) return {url:pathToFileURL(aliases[key]).href,shortCircuit:true}
    return next(key,context)
  },
})
const T=await import('three')
const {Plumes}=await import('../src/render/plumes.mjs')
hooks.deregister()

function generation(phase:number,d:number,visible=true) {
  const p=vec(303,-240,189),yaw=1.271,size=4.62
  const a={p,yaw,size,phase,tone:1,priority:0,pitch:0,fixed:true,model:'vent'}
  a.pressure=pressure(128,a,1)
  const items=[],surfaces=[]
  const r={eye:vec(p.x,p.y,p.z+d),canvas:{height:721},sy:.66,
    plume:(...args)=>items.push(args),visible:()=>visible,casts:()=>false,
    assets:{outcrop:id=>surfaces.push(id)}}
  discharge(r,a,1,d*d,128,70)
  return {items,surfaces,a}
}

test('the affected openings track the same world mouth and flow through a level change',()=>{
  for(const phase of [.2,.681,1.01,4.806,5.553,6.14]) {
    const wet=generation(phase,2.4),far=generation(phase,15)
    assert.notDeepEqual(wet.surfaces,far.surfaces)
    assert.deepEqual(wet.items,far.items)
    const {a:{p,yaw,size},items}=wet
    assert(items.length>0 && items.length<=2)
    for(const [origin,r,height,flow,,mass,fade] of items) {
      const c=Math.cos(yaw)*size,s=Math.sin(yaw)*size
      assert(spring(phase).rows.some(([x,y,z,,lip])=>{
        const q=vec(p.x+c*x+s*z,p.y+y*size-.42*r,p.z+c*z-s*x)
        return Math.abs(lip*size*.454-r)<1e-7 && distance(q,origin)<1e-7
      }))
      assert.deepEqual(flow,current(128,p.x,p.z,p.y,70))
      assert(mass!==0 && fade===1 && height>1 && origin.y+height<0)
    }
    assert.equal(generation(phase,38).items.length,0)
    assert.equal(generation(phase,3,false).items.length,0)
    assert(generation(phase,33).items.every(a=>a[6]<.22 && a[6]>0))
  }
  for(const phase of [1.7,2.5,3.78,4.14]) {
    const {items,surfaces}=generation(phase,3)
    assert.equal(items.length,0)
    assert.equal(surfaces.length,1)
  }
})

test('heat can activate an open seam without displacing the surveyed vent',()=>{
  const {a}=generation(4.8,2.4)
  const at={...a.p}
  const rates=[0,.5,1].map(priority=>{
    const site={...a,priority}
    const series=[.52,.61,.79,.94,1].map(heat=>pressure(128,site,heat))
    assert.deepEqual(series,[...series].sort((x,y)=>x-y))
    return series
  })
  assert.equal(rates[0].at(-1),1)
  assert(rates[2].every(rate=>rate===0))
  assert.deepEqual(a.p,at)
})

test('streams share one sorted batch, replace a short allocation and release the lattice',()=>{
  const shader=(vs,fs,u,opts)=>new T.RawShaderMaterial({vertexShader:vs,fragmentShader:fs,uniforms:u,...opts})
  const pile=new Plumes(shader,{})
  const {mesh,field}=pile
  const initial=pile.bytes
  const retired=[]
  for(const obj of [mesh.geometry,mesh.material,field]) obj.addEventListener('dispose',()=>retired.push(obj))
  assert.equal(mesh.material.depthWrite,false)
  assert.equal(mesh.material.side,T.BackSide)
  assert.equal(field.image.depth,field.image.width)
  assert.equal(field.wrapR,T.RepeatWrapping)
  let draws=0
  const r={render(){draws++}}
  pile.begin()
  pile.draw(r,null)
  assert.equal(draws,0)
  for(let i=0;i<43;i++)
    pile.add(vec(i,0,-1),.08,2,{x:.2,z:.04},.21,1.84,1,2**31+.1)
  pile.draw(r,null)
  assert.equal(draws,1)
  assert.equal(retired.length,1)
  assert.equal(mesh.geometry.instanceCount,43)
  const {throat,drift,flow}=mesh.geometry.attributes
  assert.equal(throat.data,drift.data)
  assert.equal(drift.data,flow.data)
  assert(throat.data.count>=43 && pile.bytes>initial)
  for(let i=0;i<43;i++) {
    assert.equal(throat.getX(i),42-i)
    assert(flow.getZ(i)>=0 && flow.getZ(i)<100)
  }
  pile.begin()
  pile.draw(r,null)
  assert.equal(draws,1)
  mesh.geometry.addEventListener('dispose',()=>retired.push(mesh.geometry))
  pile.dispose()
  assert.equal(retired.length,4)
  assert(retired.includes(mesh.material) && retired.includes(mesh.geometry) && retired.includes(field))
})
