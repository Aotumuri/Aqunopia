import assert from 'node:assert/strict'
import { test } from 'node:test'
import { distance,heading,inclination,length,madd,offset,scale,sub,TAU,unit,vec,type Vec } from '../src/core/math.ts'
import { advance,steer } from '../src/life/behavior.ts'
import { overlaps,skim } from '../src/life/contact.ts'
import { Pelagic } from '../src/life/pelagic.ts'
import { cruise,feeding,tailRate } from '../src/life/sleeper.ts'
import type { Batches } from '../src/render/batches.ts'
import { ground } from '../src/world/ground.ts'
import { naturalBed,OFFICIAL,seedKey } from '../src/world/ocean.ts'
import { Obstacles } from '../src/world/solids.ts'

function margin(eye=vec(437,-10,-60)) {
  const seed=seedKey(OFFICIAL)
  const space={floor:ground(naturalBed(seed)),obstacles:new Obstacles(),surface:-.35}
  const life=new Pelagic(seed,space,{})
  life.refresh(eye,36)
  const shark=life.animals.filter(a=>a.kind==='sleeper')
    .sort((a,b)=>distance(a.p,eye)-distance(b.p,eye))[0]
  assert(shark)
  return {space,life,shark}
}

test('the cold predator carries its cruise speed through a turn',()=>{
  const dt=1/30
  for(const location of [vec(437,-10,-60),vec(-349,-460,420)]) {
    const {shark:a,space}=margin(location)
    const start=a.beat
    let path=0
    for(let i=0;i<2700;i++){
      const c={eye:vec(1000,0,0),space,drift:vec(),sun:.834,time:36+i*dt,gentle:false}
      const p=a.p
      steer(a,[],c,dt)
      advance(a,c,dt)
      path+=distance(p,a.p)
    }
    const hz=(a.beat-start)/TAU/90
    assert(path/90>.29 && path/90<.39)
    assert(hz>.13 && hz<.17)
  }
})

test('a reversal limits yaw, pitch and thrust independently',()=>{
  const {shark:a}=margin()
  const dt=1/60
  a.velocity=vec(.34,0,0)
  assert(Math.abs(tailRate(.34)/TAU-.15)<1e-8)
  for(const target of [vec(-3,-2,0),vec(-.01,.01,0)]) {
    const next=cruise(a,target,dt)
    assert(Math.abs(heading(next)-heading(a.velocity))<.217*dt)
    assert(Math.abs(inclination(next))<.12*dt)
    assert(length(next)>.34-.113*dt && length(next)<.34+.085*dt)
  }
})

test('only prey close to the ventral jaw can be taken',()=>{
  const {shark:a}=margin()
  a.velocity=vec(.36,0,0)
  const prey=(p:Vec)=>({...a,p,size:.19,radius:.082})
  assert(feeding(a,prey(offset(a.p,.419*a.size,-.044*a.size,0))))
  assert(!feeding(a,prey(offset(a.p,.419*a.size,.064*a.size,0))))
  assert(!feeding(a,prey(offset(a.p,.13*a.size,0,.092*a.size))))
  assert(!feeding(a,prey(offset(a.p,-.399*a.size,0,0))))
})

test('encounter fading keeps the whole body at natural scale and preserves the stock',()=>{
  const {life,shark:a}=margin()
  life.animals=[a]
  const calls:number[]=[]
  const r={eye:a.p,reach:120,sy:.55,canvas:{height:768},visible:()=>true,
    swim(id:number,p:Vec,yaw:number,pitch:number,size:number,stroke:{presence:number}) {
      assert(id>=200 && id<=202)
      assert.equal(size,a.size)
      calls.push(stroke.presence)
      return true
    }}
  const batches={r} as unknown as Batches
  for(const d of [2,1.5,1]) {
    r.eye=offset(a.p,d*a.size,0,0)
    life.draw(batches,.16,true,38)
  }
  assert.equal(calls.length,2)
  assert.equal(calls[0],1)
  assert(calls[1]>0 && calls[1]<1)
  assert(overlaps(a,a.p,38))
  life.leaveRoom(a.p,38)
  assert(!life.animals.includes(a))
  life.refresh(a.p,39)
  assert(!life.animals.some(b=>overlaps(b,a.p,39)))
  assert.deepEqual(life.losses,{})
})

test('approaching the moving head, fin or tail allows an outward retreat',()=>{
  const {shark:a}=margin()
  const sea={floor:()=>-1500,obstacles:new Obstacles(),surface:0}
  for(const x of [.409,.16,-.394]) {
    a.velocity=vec(.34,0,0)
    let p=offset(a.p,x*a.size,-3,.046),contacts=0
    for(let i=0;i<125;i++) {
      a.p=madd(a.p,a.velocity,1/60)
      a.beat+=tailRate(.34)/60
      const focus=offset(a.p,x*a.size,0,0)
      const v=scale(unit(i<61?sub(focus,p):sub(p,a.p)),18)
      const target=madd(p,v,1/60),time=36+i/60
      const pass=skim(sea,[a],time,p,target,v)
      if(pass) contacts++
      p=pass?.position??target
      assert(!overlaps(a,p,time))
    }
    assert(contacts>8)
    assert(distance(a.p,p)>15)
  }
})
