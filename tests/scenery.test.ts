import assert from 'node:assert/strict'
import test from 'node:test'
import { vec } from '../src/core/math.ts'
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
