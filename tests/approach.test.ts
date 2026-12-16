import assert from 'node:assert/strict'
import { test } from 'node:test'
import { distance, dot, length, madd, scale, sub, unit, vec, type Vec } from '../src/core/math.ts'
import { burst, evade } from '../src/life/forage.ts'
import { Pelagic } from '../src/life/pelagic.ts'
import { OFFICIAL, seedKey } from '../src/world/ocean.ts'
import { free, Obstacles } from '../src/world/solids.ts'

const home=vec(0,-5,0)
const away=vec(0,0,-1)

function swimmer(key:string) {
  const space={floor:()=>-14,obstacles:new Obstacles(),surface:-.35}
  const life=new Pelagic(seedKey(OFFICIAL),space,{})
  life.refresh(home,36)
  const a=life.animals.find(a=>a.key===key)!
  a.p={...home}
  a.velocity=a.next=vec(.14,0,0)
  a.nest={...a.nest,p:{...home}}
  life.animals=[a]
  const c={eye:madd(home,away,-1),time:36,drift:vec(),space,sun:1,gentle:false}
  return {a,life,c}
}

test('looming depends on the direction of travel, a quiet eye still has a boundary',()=>{
  for(const key of ['r4#0','r4#2','r3#2']) {
    function alert(observer?:Vec) {
      const {a,c}=swimmer(key)
      evade(a,{...c,observer},away,1,vec())
      return a.danger
    }
    const still=alert(),slow=alert(scale(away,.41)),rapid=alert(scale(away,2.6))
    assert(still<.1 && slow>still && rapid>slow)
    assert(alert(vec(2.6,0,0))<slow)
    assert(alert(scale(away,-2.6))<slow)
    const {a,c}=swimmer(key)
    const push=evade(a,c,away,a.radius+.39,vec())
    assert(dot(push,away)>1 && a.danger>still)
  }
})

test('a fast start clears the path, keeps separation forces and releases',()=>{
  for(const key of ['r4#0','r3#2']) {
    const {a,c}=swimmer(key)
    const observer=scale(away,2.6)
    const side=vec(.28,.03,0)
    const base=evade(a,{...c,observer},away,1,vec())
    const first=a.escape!
    assert(first && first.direction.x>0)
    const jump=evade(a,{...c,observer,time:36.18},away,1,side)
    assert.equal(first,a.escape)
    assert(distance(sub(jump,base),side)<1e-8)
    assert(burst(a,36.1)>.91 && burst(a,36.61)===0)
    evade(a,{...c,time:36.61},away,1,vec())
    assert.equal(a.escape,undefined)
  }
})

test('an observer passage leaves room, the school settles after it has gone',()=>{
  for(const hz of [24,30,32]) {
    const {a,life,c}=swimmer('r3#2')
    const dt=1/hz
    let greatest=0,nearest=Infinity,correction=0
    for(let i=0;i<hz*6;i++){
      const eye=madd(home,away,-2.9+Math.min(6,i*dt*2.56))
      const before=a.p
      life.step(eye,36+i*dt,dt,false)
      greatest=Math.max(greatest,a.danger)
      nearest=Math.min(nearest,distance(eye,a.p))
      correction+=distance(sub(a.p,before),scale(a.velocity,dt))
      assert(free(c.space,a.p,a.radius))
    }
    assert(greatest>.7 && a.danger<.02)
    assert(nearest>.39+a.radius && correction<.0001)
    assert(distance(a.p,home)<1.7)
    assert.deepEqual(life.animals,[a])
    assert.deepEqual(life.losses,{})
  }
})

test('returning from a remote site or restoring a pose is not a rush',()=>{
  for(const reset of [false,true]) {
    const {a,c,life}=swimmer('r4#0')
    const start=madd(c.eye,away,reset?-.11:-1.7)
    life.step(start,36,1/30,false)
    if(reset) life.leaveRoom(c.eye,36)
    life.step(c.eye,36+1/30,1/30,false)
    assert(length(a.velocity)<1 && a.danger<.1)
    assert.equal(a.escape,undefined)
    assert(dot(unit(sub(a.p,c.eye)),away)>.9)
  }
})
