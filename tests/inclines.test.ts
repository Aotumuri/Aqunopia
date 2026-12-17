import { test } from 'node:test'
import assert from 'node:assert/strict'
import { distance, dot, scale, unit, vec } from '../src/core/math.ts'
import { MAX, Motion } from '../src/explore/motion.ts'
import { fresh } from '../src/state/session.ts'
import { ground } from '../src/world/ground.ts'
import { MAX_COORD, naturalBed, seedKey, type Bed } from '../src/world/ocean.ts'
import { block, free, Obstacles, sweep } from '../src/world/solids.ts'

const sea=(floor:Bed)=>({floor,obstacles:new Obstacles(),surface:-.29})

test('an uphill command loses its inward component at different rates and origins',()=>{
  for(const offset of [0,MAX_COORD-20]) for(const fps of [30,60,90,144]) {
    for(const grade of [.05,.2,.4,.8,1,1.25,2,3,7]) {
      const space=sea(x=>-48+(x-offset)*grade)
      const p=sweep(space,vec(offset,-43,-offset),vec(0,-6,0))
      const n=unit(vec(-grade,1))
      assert(free(space,p,.29))
      for(let i=0;i<120;i++) {
        const angle=i*Math.PI/60
        const dir=vec(Math.cos(angle),0,Math.sin(angle))
        const next=sweep(space,p,scale(dir,MAX/fps))
        const expected=MAX*Math.sqrt(1-Math.min(0,dot(n,dir))**2)
        const tolerance=offset?.025:1.e-8
        assert(Math.abs(fps*distance(p,next)-expected)<tolerance)
        assert(free(space,next,.29))
      }
    }
  }
})

test('a rising bottom never lifts the eye through the underside of a thin shelf',()=>{
  const space=sea(x=>-10+x)
  space.obstacles.include([block(vec(0,-8,0),vec(4,.006,5))])
  const p=sweep(space,vec(0,-9,0),vec(0,-1,0))
  for(const fps of [30,60,144]) {
    let q=p
    for(let i=0;i<fps;i++) {
      const next=sweep(space,q,vec(MAX/fps,0,0))
      assert(free(space,next,.29))
      assert(next.y<=-8.296 && distance(q,next)<=MAX/fps+1.e-9)
      q=next
    }
    assert(q.x>1 && q.x<1.5)
    const back=sweep(space,q,vec(-2,0,0))
    assert(back.x<0 && free(space,back,.29))
  }
})

test('the full-speed eye advances over changing triangles without a distance bonus',()=>{
  for(const name of ['Aqunopia','稜線','星潮','冬の星図 🐋']) {
    const space=sea(ground(naturalBed(seedKey(name)))),{pose}=fresh(0,name)
    const motion=new Motion()
    for(let i=0;i<1200;i++) {
      const direction=vec(Math.cos(i),0,Math.sin(i))
      const x=Math.sin(i*13)*1310,z=Math.cos(i*17)*3150
      const above=vec(x,Math.min(-.6,space.floor(x,z)+16),z)
      assert(free(space,above,.29))
      const p=sweep(space,above,vec(0,-16,0))
      assert(free(space,p,.29))
      for(const fps of [30,60,144]) {
        pose.p=p
        motion.velocity=scale(direction,MAX)
        motion.move(space,pose,{direction,speed:MAX},vec(),1/fps)
        assert(free(space,pose.p,.29))
        assert(motion.speed>.01 && motion.speed<=MAX+1.e-7)
        assert(Math.abs(motion.speed-distance(p,pose.p)*fps)<1.e-8)
      }
    }
  }
})
