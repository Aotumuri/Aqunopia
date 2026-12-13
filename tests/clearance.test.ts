import assert from 'node:assert/strict'
import test from 'node:test'
import { distance, heading, inclination, length, look, scale, vec } from '../src/core/math.ts'
import { advance, steer, type Animal } from '../src/life/behavior.ts'
import { deepEnough, turningSpace } from '../src/life/clearance.ts'
import { Obstacles } from '../src/world/solids.ts'

test('a wide filter feeder has time to bank before its wings reach a distant outcrop',()=>{
  const space={floor:()=>-580,surface:0,obstacles:new Obstacles()}
  const outcrop={p:vec(0,-360,-65),radius:21}
  space.obstacles.horizons.add(outcrop)
  const p=vec(0,-360,0),v=scale(look(0),1.44)
  assert(!deepEnough(space,vec(0,-360,-34),24))
  assert(deepEnough(space,p,24))
  const nest={key:'pass',p:vec(0,-360,-104),heading:0,phase:.6,spread:36,kind:'veil',count:1} as const
  const a:Animal={key:'pass#0',kind:'veil',size:24,velocity:v,next:v,radius:1.92,p,
    phase:.37,bank:0,beat:.37,danger:0,nest,born:0,tone:1,lastMeal:-30}
  const dt=1/30
  let closest=Infinity
  for(let i=0;i<3600;i++){
    const c={space,eye:vec(0,-500,0),drift:vec(-.087,.031,.119),sun:0,gentle:false,time:i*dt}
    const v=a.velocity,beat=a.beat
    if(i%12===0) steer(a,[],c,.4)
    advance(a,c,dt)
    const angle=heading(a.velocity)-heading(v)
    assert(Math.abs(Math.atan2(Math.sin(angle),Math.cos(angle)))<.12*dt)
    assert(Math.abs(inclination(a.velocity)-inclination(v))<.082*dt)
    assert(Math.abs(length(a.velocity)-length(v))<.197*dt)
    assert(a.beat>beat && a.beat-beat<.6*dt)
    closest=Math.min(closest,turningSpace(space,a.p,a.size))
  }
  assert(closest>0 && closest<18)
  assert(distance(a.p,p)>28)
  space.obstacles.horizons.delete(outcrop)
  assert(deepEnough(space,outcrop.p,24))
})
