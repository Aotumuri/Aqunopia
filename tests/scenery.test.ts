import assert from 'node:assert/strict'
import test from 'node:test'
import { vec } from '../src/core/math.ts'
import { frontierGoal } from '../src/explore/frontier.ts'
import { aisle, scenicGoal } from '../src/explore/scenery.ts'
import { Crossing, nextBank } from '../src/explore/passages.ts'
import { bearing } from '../src/explore/route.ts'
import { Survey } from '../src/explore/survey.ts'
import { free, Obstacles, unobstructed } from '../src/world/solids.ts'

test('a flexible canopy can frame a line of travel without hiding the eye',()=>{
  const p=vec(0,-4,0),end=vec(0,-3,-12)
  const column=(x:number,z:number,y=-9)=>({p:vec(x,y,z),height:10,radius:2})
  assert(aisle(p,end,[column(0,-3)])<-1)
  assert(aisle(p,end,[column(4.7,-5)])>0)
  assert.equal(aisle(p,end,[column(0,-6,-22)]),0)
  assert.equal(aisle(p,end,[column(0,4),column(0,-16)]),0)
  assert.equal(aisle(p,end,[]),0)
})

test('scenic swims follow a visible shelf in preference to a steep drop without charting it',()=>{
  const survey=new Survey([])
  const sea={obstacles:new Obstacles(),surface:0,
    floor:(_x:number,z:number)=>-36+Math.min(0,z+3)*5}
  const a=scenicGoal(sea,survey,vec(0,-31,0),0,0,[])!
  assert(free(sea,a,.61))
  assert(a.z>-5 && Math.abs(a.x)>9)
  assert.equal(survey.samples.length,0)
  assert.equal(survey.visits.size,0)
})

test('deep scenic starts retain local exploration without a scripted ascent',()=>{
  const survey=new Survey([])
  const sea={obstacles:new Obstacles(),surface:0,floor:()=>-620}
  const a=scenicGoal(sea,survey,vec(0,-614,0),0,16,[])!
  assert(free(sea,a,.61))
  assert(a.y<-610 && a.z<-11)
})

test('unexplored bearings consult the chart without adding visits from probes',()=>{
  const sea={obstacles:new Obstacles(),surface:0,floor:()=>-26}
  const p=vec(0,-20,0),survey=new Survey([])
  const pick=()=>frontierGoal(sea,survey,p,0,0,false,[])!
  const first=pick()
  assert(first.z<-22)
  assert.equal(survey.samples.length,0)
  survey.mark(first,0)
  const next=pick()
  assert(!survey.visited(next))
  assert.equal(survey.samples.length,1)
  assert.equal(survey.visits.size,1)
})

test('a lamp opens the downhill face without preventing deep swimming in the dark',()=>{
  const survey=new Survey([])
  const sea={obstacles:new Obstacles(),surface:0,floor:(_x:number,z:number)=>-129+.35*z}
  const p=vec(0,-123,0)
  const a=frontierGoal(sea,survey,p,0,0,false,[])!
  const b=frontierGoal(sea,survey,p,0,0,true,[])!
  assert(free(sea,a,.61) && a.y>p.y)
  assert(free(sea,b,.61) && b.y<p.y)
  const plain={...sea,floor:()=>-505}
  const c=frontierGoal(plain,survey,vec(0,-500,0),0,0,false,[])!
  assert(c.y<-497 && c.z<-17)
})

test('short rising shelves remain available on a steep wall',()=>{
  const survey=new Survey([]),p=vec(0,-123,0)
  const sea={obstacles:new Obstacles(),surface:0,floor:(_x:number,z:number)=>-130-3.6*z}
  const goal=frontierGoal(sea,survey,p,0,0,false,[])!
  assert(goal.y>p.y+4 && Math.hypot(goal.x,goal.z)<=12)
  assert(unobstructed(sea,p,goal,.48))
  assert.equal(survey.samples.length,0)
})

test('the personal viewing track is distinct from measured chart data',()=>{
  const p=vec(0,-20,0),survey=new Survey([])
  const sea={obstacles:new Obstacles(),surface:0,floor:()=>-26}
  const start=scenicGoal(sea,survey,p,0,0,[])!
  const next=scenicGoal(sea,survey,p,0,0,[],[vec(0,-29,-18),p])!
  assert(Math.abs(start.x)<.01 && Math.abs(next.x)>7)
  assert.equal(survey.visits.size,0)
  assert.equal(survey.samples.length,0)
})

test('near steering keeps approaching stems beside the view while allowing departure',()=>{
  const sea={obstacles:new Obstacles(),surface:0,floor:()=>-18}
  const p=vec(0,-12,0),ahead=vec(0,0,-1)
  const steer=(z:number,y=-18)=>bearing(sea,p,ahead,ahead,6,[{p:vec(0,y,z),height:13,radius:2}])
  assert(Math.abs(steer(-4).x)>.35)
  assert.deepEqual(steer(3),ahead)
  assert.deepEqual(steer(-4,-36),ahead)
  assert.deepEqual(bearing(sea,p,ahead,ahead,6),ahead)
})

test('a later crossing can span an intervening strait without charting the opposite bank',()=>{
  const sea={obstacles:new Obstacles(),surface:0,
    floor:(x:number,z:number)=>Math.abs(x)>9?-391:z< -166 || Math.abs(z)<16?-28:-184}
  const p=vec(0,-20,0),track=Array.from({length:21},()=>p),survey=new Survey([])
  assert.equal(nextBank(sea,survey,track.slice(0,5),0),undefined)
  const bank=nextBank(sea,survey,track,0)!
  assert(bank.z< -166)
  assert.equal(nextBank(sea,survey,track,0,true),undefined)
  assert.equal(survey.samples.length,0)
  assert.equal(nextBank({...sea,floor:()=>-411},survey,track,0),undefined)
  const crossing=new Crossing()
  const first=crossing.seek(sea,survey,track,0,200,2)!
  assert(Math.abs(first.z)>10)
  assert.deepEqual(crossing.seek(sea,survey,track,Math.PI,206,2),first)
  track.push(bank)
  assert.equal(crossing.seek(sea,survey,track,0,216,2),undefined)
  assert.equal(survey.visits.size,0)
})

test('a passage prefers the unobserved bank over another layer in a known channel',()=>{
  const sea={obstacles:new Obstacles(),surface:0,
    floor:(x:number,z:number)=>Math.abs(x)>7 || z> -90?-215:-21}
  const p=vec(0,-20,0),track=Array.from({length:23},()=>p),survey=new Survey([])
  const start=nextBank(sea,survey,track,0)!
  assert.equal(start.z,-96)
  for(const x of [-24,0,24]) for(const z of [-72,-96,-120,-144])
    survey.mark(vec(x,-31,z),0)
  assert.equal(survey.visited(start),false)
  const entries=survey.samples.length
  const goal=nextBank(sea,survey,track,0)!
  assert(goal.z<=-168)
  assert.equal(survey.samples.length,entries)
})
