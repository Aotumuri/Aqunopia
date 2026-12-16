import test from 'node:test'
import assert from 'node:assert/strict'
import { collect, cone, darkGain, fixture, localWeight, penumbra, type Light } from '../src/render/lights.ts'
import { vec } from '../src/core/math.ts'

test('local lighting is camera relative, bounded, and continuous at a ranking tie',()=>{
  const x=2**36
  const sources:Light[]=Array.from({length:9},(_,i)=>({p:vec(x+i,-2,0),reach:7,color:[1,1,1]}))
  const active=collect(sources,vec(x+.5,-2,0))
  assert.equal(active.length,6)
  assert.equal(active[0].point.x,-.5)
  assert.equal(collect(sources,vec()).length,0)
  assert.equal(collect(sources,vec(x+3,-2,0))[5].fade,0)
})

test('a fixed beam rebases its aim and hands off through a continuous zero',()=>{
  const x=2**32
  const a={p:vec(x-4,4,0),reach:9,color:[1,.43,.27] as const,aim:vec(x-4,1,1)}
  const b={p:vec(x+4,4,0),reach:9,color:[1,.43,.27] as const,aim:vec(x+4,1,1)}
  const choose=(d:number)=>fixture(collect([a,b],vec(x+d,2,0)))
  assert.equal(choose(0),undefined)
  for(const k of [-1,1]) {
    assert.equal(choose(k*24),undefined)
    assert((choose(k*.01)?.fade??1)<.001)
    assert.equal(choose(k*3)?.fade,1)
    assert.deepEqual(choose(k*3)?.target,vec(k,-1,1))
  }
  assert.equal(fixture(collect([{...a,aim:undefined}],a.p)),undefined)
})

test('a projector preserves its cone as the shadow passes to a second source',()=>{
  const x=2**32
  const a:Light={p:vec(x,7,0),aim:vec(x,7,-3),color:[1,.72,.16],reach:15,halfAngle:.84}
  const b:Light={...a,p:vec(x+18,7,0),aim:vec(x+19,8,2),halfAngle:undefined}
  function sample(offset:number) {
    const lights=collect([a,b],vec(x+offset,7,0))
    const custom=lights.find(l=>l.halfAngle!==undefined)!
    const pool=lights.find(l=>l!==custom)!
    assert.equal(cone(pool),undefined)
    const weights=cone(custom)!
    const response=(angle:number)=>Math.sin(angle)*weights[0]+Math.cos(angle)*weights[2]+weights[3]
    assert(Math.abs(response(.84))<1e-6)
    assert(Math.abs(response(.84*(1-penumbra))-1)<1e-6)
    assert(response(0)>1 && response(Math.PI)<0)
    return fixture(lights)
  }
  assert.equal(sample(2)?.halfAngle,.84)
  assert.equal(sample(9),undefined)
  assert.equal(sample(14)?.target.y,1)
  assert.equal(cone(collect([{...a,aim:a.p}],a.p)[0]),undefined)
  assert.equal(cone(collect([{...a,halfAngle:1e-11}],a.p)[0]),undefined)
  for(let i=0;i<12;i++){
    const gap=8.99-i*.192
    const change=Math.abs((sample(gap)?.fade??0)-(sample(gap-.192)?.fade??0))
    assert(change<.123)
  }
})

test('the view fill reaches zero before a nearby beam and does not flash back at a tie',()=>{
  const source:Light={p:vec(),color:[.2,.6,.4],aim:vec(0,1,0),reach:5}
  const other={...source,p:vec(4,0,0)}
  const pair=[source,other]
  assert.equal(localWeight([],vec()),1)
  assert.equal(localWeight([{...source,indirect:true}],vec()),1)
  assert.equal(localWeight([{...source,aim:undefined}],vec()),1)
  for(const x of [1.99999,2,2.00001]) assert.equal(localWeight(pair,vec(x,0,0)),0)
  for(const z of [0,13,17.99,18]) assert.equal(localWeight([source],vec(0,0,z)),0)
  assert.equal(localWeight([source],vec(0,0,24)),.5)
  assert.equal(localWeight([source],vec(0,0,30)),1)
  for(let i=1;i<400;i++) {
    const p=vec(0,0,.1*i)
    const w=localWeight([source],p)
    assert(Math.abs(w-localWeight([source],vec(0,0,p.z-.1)))<.013)
    if(fixture(collect([source],p))) assert.equal(w,0)
  }
})

test('angular contribution keeps a distant bright pool ahead of dim neighbors',()=>{
  const small:Light[]=Array.from({length:6},(_,i)=>({
    p:vec(i,0,23+i),reach:8,color:[.12,.17,.28],
  }))
  const lamp:Light={p:vec(0,0,61),reach:16,color:[1.35,.64,.31]}
  const fading:Light={p:vec(),reach:6,color:[.0001,.0002,.0004]}
  const points=collect([fading,...small,lamp],vec())
  assert.equal(points.length,6)
  assert.equal(points[0].color,lamp.color)
  assert.equal(points[0].fade,1)
  assert(!points.some(p=>p.color===fading.color))
  const pack=collect([...small,lamp],vec())
  assert.deepEqual(points,pack)
  assert.deepEqual(collect([{...lamp,color:[0,0,0]}],lamp.p),[])
})

test('a pulse crossing the active boundary fades on both sides of the exchange',()=>{
  const steady:Light[]=Array.from({length:6},(_,i)=>({
    p:vec(i+1,0,0),reach:6,color:[.1,.6,.3],
  }))
  const evaluate=(power:number)=>{
    const pulse:Light={p:vec(0,0,6),reach:6,color:[power,0,0]}
    const active=collect([...steady,pulse],vec())
    return active.at(-1)!
  }
  assert.equal(evaluate(.6).fade,0)
  assert.equal(evaluate(.601).point.z,6)
  assert.equal(evaluate(.599).point.x,6)
  for(const k of [-1,1]){
    const wide=evaluate(.6+.001*k).fade
    const narrow=evaluate(.6+.00001*k).fade
    assert(wide>0 && narrow>0 && narrow<.011*wide)
  }
})

test('deep adaptation keeps black water separate from a steady light field',()=>{
  const lit:Light={p:vec(0,-100,0),reach:31,color:[1,.87,.72]}
  const eye=(z:number)=>vec(0,-100,z)
  const points=[lit,{...lit,indirect:true}]
  assert.equal(darkGain(14,1,false,points,eye(100)),0)
  assert.equal(darkGain(100,1,false,[],eye(0)),1)
  assert.equal(darkGain(100,1,false,points,eye(100)),1)
  assert(darkGain(600,1,false,[],eye(0))<.5)
  const gain=(z:number)=>darkGain(100,1,false,points,eye(z))
  assert(gain(0)<.4 && gain(0)<gain(45) && gain(45)<gain(90))
  assert.equal(gain(45),darkGain(100,1,false,[lit],eye(45)))
  assert(darkGain(100,1,true,[],eye(0))<.3)
  for(let i=0;i<100;i++) assert(Math.abs(gain(i)-gain(i+.001))<.0001)
})

test('a short projector keeps its cone without replacing the current shadow',()=>{
  const head:Light={p:vec(0,1,0),aim:vec(0,-1,0),reach:2,color:[.9,.8,.6],halfAngle:.78,castShadow:false}
  const far:Light={p:vec(0,12,0),aim:vec(0,5,0),reach:15,color:[.9,.8,.6]}
  const eye=vec()
  for(const v of [.05,.4,1]) {
    const blink:Light={...head,color:[v,v,v]}
    const one=collect([blink],eye)
    assert(cone(one[0]))
    assert(!fixture(one))
    for(const detail of [true,false]) assert.equal(localWeight([blink],eye,detail),1)
    const pair=collect([blink,far],eye)
    const current=fixture(pair)!
    assert.deepEqual(current.target,far.aim)
    assert.equal(current.fade,fixture(collect([far],eye))!.fade)
  }
})
