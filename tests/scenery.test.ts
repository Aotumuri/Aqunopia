import assert from 'node:assert/strict'
import test from 'node:test'
import { vec } from '../src/core/math.ts'
import { frontierGoal } from '../src/explore/frontier.ts'
import { aisle, scenicGoal } from '../src/explore/scenery.ts'
import { Survey } from '../src/explore/survey.ts'
import { free, Obstacles } from '../src/world/solids.ts'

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
