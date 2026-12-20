import { test } from 'node:test'
import assert from 'node:assert/strict'
import { vec } from '../src/core/math.ts'
import { chartFrame, depthLimit, division, focusDepth, grip, levelRuler, pickSample, stacks, turn, type ChartView } from '../src/explore/projection.ts'
import type { Reading } from '../src/state/session.ts'

const eye=vec(2,-5.7,-1)
const view=():ChartView=>({volume:false,spin:.62,tilt:.88,zoom:14,center:{...eye},slice:0,depth:eye.y})
const samples:Reading[]=[[5,-4,-1,1],[5,-81,-1,2],[5,-81.1,-1,0]]

test('an empty chart has nothing to pick, including at a supplied bearing',()=>{
  const frame=chartFrame(view(),1360,740)
  assert.equal(pickSample(frame,[],[],680,370,18),undefined)
  assert.equal(pickSample(frame,samples,[],0,0,10),undefined)
  assert.equal(depthLimit(eye,[],[]),20)
  assert.equal(depthLimit(eye,samples,[]),90)
  assert.equal(depthLimit(eye,samples,[vec(2,-1721.1,7)]),1730)
})

test('a recorded upper return cannot mask a second visit to a lower level',()=>{
  const v=view()
  const pick=()=>pickSample(chartFrame(v,1360,740),samples,[],722,370,5)
  assert.deepEqual(pick(),vec(5,-81.1,-1))
  v.slice=2
  assert.deepEqual(pick(),vec(5,-4,-1))
  v.depth=-40
  assert.equal(pick(),undefined)
  v.depth=-81
  assert.deepEqual(pick(),vec(5,-81.1,-1))
  assert.deepEqual(eye,vec(2,-5.7,-1))
})

test('oblique depth selection puts the chosen slice in the frame, preserving perspective order',()=>{
  const v=view()
  v.volume=true
  v.slice=2
  v.depth=-1648
  let frame=chartFrame(v,1360,740)
  const p=vec(2,-1648,-1)
  assert.deepEqual(frame.project(2,-1648,-1),[680,370])
  assert(frame.project(2,-1647,-1)[1]<370)
  assert(!frame.inside(eye.y))
  assert.deepEqual(pickSample(frame,samples,[p],680,370,5),p)
  focusDepth(v,vec(51,-7.7,100))
  assert.equal(v.depth,-7.7)
  turn(v,113,210)
  frame=chartFrame(v,1360,740)
  assert.deepEqual(frame.project(51,-7.7,100),[680,370])
  assert(frame.inside(-7.7))
  const [north,elevation]=frame.project(51,-7.7,99)
  assert(Math.abs(Math.atan2(north-680,370-elevation)-frame.heading(0))<1.e-10)
  assert(v.tilt>0 && v.tilt<Math.PI*.5)
  v.volume=false
  turn(v,-28,14)
  assert.deepEqual(v.center,vec(53,-7.7,99))
  assert.deepEqual(eye,vec(2,-5.7,-1))
})

test('a clicked mark takes precedence only within the active slice and visible viewport',()=>{
  const v=view()
  const p=vec(5,-77,-1)
  assert.deepEqual(pickSample(chartFrame(v,1360,740),samples,[p],722,370,4),p)
  v.slice=3
  assert.deepEqual(pickSample(chartFrame(v,1360,740),samples,[p],722,370,4),vec(5,-4,-1))
  const edge=vec(eye.x-681/14,eye.y,-1)
  assert.equal(pickSample(chartFrame(v,1360,740),[],[edge],1,370,5),undefined)
})

test('pinch and zoom keep an actual return at the new contact, even on a tilted section',()=>{
  for(const volume of [false,true]) for(const scale of [.0001,.82,3.4,22]){
    const v=view()
    v.volume=volume
    v.slice=7
    v.depth=-79
    const p=vec(5,-81,-1)
    const project=()=>chartFrame(v,1360,740).project(p.x,p.y,p.z)
    const [x,y]=project()
    grip(v,scale,x-680,y-370,x-680+79,y-370-12)
    const [a,b]=project()
    assert(Math.abs(a-x-79)<1.e-6)
    assert(Math.abs(b-y+12)<1.e-6)
    assert(v.zoom>=.013 && v.zoom<=88)
    assert.equal(v.depth,-79)
    assert.equal(v.center.y,eye.y)
  }
})

test('distance rings use a 1–2–5 scale over local and regional projections',()=>{
  for(const scale of [.1,1,10,100,1000]){
    for(const [goal,result] of [[1.38,1],[1.9,2],[3.1,2],[4.7,5],[8.2,10]]) {
      assert(Math.abs(division(goal*scale)/scale-result)<1.e-6)
    }
  }
})

test('the depth ruler matches projected depth through the centre and never extends above the water',()=>{
  const v=view()
  assert.deepEqual(levelRuler(chartFrame(v,1360,740),2),[])
  v.volume=true
  for(const tilt of [.05,.6,1.45]) for(const zoom of [.013,14,88]) {
    Object.assign(v,{tilt,zoom})
    const f=chartFrame(v,1360,740)
    const marks=levelRuler(f,2)
    assert.equal(marks.filter(m=>m.primary).length,1)
    for(const {top,depth} of marks) {
      assert(depth>=0)
      const y=f.project(v.center.x,-depth,v.center.z)[1]
      assert(Math.abs(top*2-y)<1.e-6)
    }
  }
})

test('stacked marks retain observed anchors, separate with scale and obey the active level',()=>{
  const a=vec(0,-6,0),b=vec(.7,-6,0),c=vec(0,-34,0)
  const outside=vec(350,-6,0)
  const marks=[a,b,c,outside],v=view()
  function visible() {
    return stacks(chartFrame(v,1360,740),marks,13).map(g=>[g.p,g.count])
  }
  assert.deepEqual(visible(),[[c,3]])
  v.slice=2
  assert.deepEqual(visible(),[[b,2]])
  v.zoom=56
  assert.deepEqual(visible(),[[b,1],[a,1]])
  v.depth=-34
  assert.deepEqual(visible(),[[c,1]])
  assert.equal(marks.length,4)
})
