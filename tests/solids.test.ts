import { test } from 'node:test'
import assert from 'node:assert/strict'
import { PI, vec } from '../src/core/math.ts'
import { beam, block, cylinder, disc, ellipsoid, facet, free, Obstacles, separation, sweep, unobstructed } from '../src/world/solids.ts'

function space() { return { floor: (x:number) => -16 + Math.min(4,Math.max(0,x*1.4)), surface: -.4, obstacles: new Obstacles() } }

test('a thin rotated wall stops high speed travel and permits a tangent escape', () => {
  const sea = space()
  const wall = block(vec(8,-5,0),vec(8,4,.015),PI/4)
  const remove = sea.obstacles.include([wall])
  const a = vec(0,-5,-8), b = vec(16,-5,8)
  assert(!unobstructed(sea,a,b,.29))
  const p = sweep(sea,a,vec(16,0,16))
  assert(p.x < 8 && p.z < 0 && separation(wall,p)>=.29)
  assert(free(sea,p,.29))
  const q = sweep(sea,p,vec(0,0,-5))
  assert(q.z < p.z-4)
  remove()
  assert.equal(sea.obstacles.bins.size,0)
  assert(unobstructed(sea,a,b,.29))
})

test('spherical agents, thick posts and oblique spans use the same volume as movement', () => {
  const sea = space()
  for(const item of [cylinder(vec(0,-6,0),1,2),ellipsoid(vec(0,-6,0),vec(2,3,1)),
    beam(vec(-2,-5,0),vec(2,-7,0),.3)]) {
    const off = sea.obstacles.include([item])
    for (const radius of [.09,.29,.8]) {
      const end = sweep(sea,vec(0,-6,4),vec(0,0,-9),radius)
      assert(end.z>0 && free(sea,end,radius))
    }
    off()
  }
})

test('limits hold under simultaneous vertical and lateral commands', () => {
  const sea = space()
  const a = sweep(sea,vec(0,-7,0),vec(-3,100,1))
  assert(a.y <= sea.surface-.29)
  const b = sweep(sea,a,vec(9,-100,0))
  assert(free(sea,b,.29))
  assert(b.y >= sea.floor(b.x)+.29)
})

test('a sloping double-sided sheet blocks both ways and leaves its opposite corner clear',()=>{
  const sea=space()
  const face=facet(vec(-5,-7,-5),vec(5,-7,-5),vec(-5,-3,5))
  const drop=sea.obstacles.include([face])
  assert(separation(face,vec(-2,-5,0))<1e-6)
  assert(separation(face,vec(3,-5,3))>2)
  assert(separation(face,vec(-5.1,-7,-5))<.11)
  assert(!unobstructed(sea,vec(-3,-2,-1),vec(-3,-11,-1)))
  for(const sign of [-1,1]) {
    const a=vec(-2,-5+sign*3,0)
    const b=sweep(sea,a,vec(0,-sign*4,0))
    assert(free(sea,b,.29))
    assert((b.y+5-b.z*.4)*sign>0)
  }
  drop()
  assert.equal(sea.obstacles.bins.size,0)
})

test('a rotated flat-ended disc stops a sweep at its face and leaves its rim clear',()=>{
  const s=space(),o=vec(0,-6,0)
  const support=disc(o,1.5,.165,Math.PI/2)
  const remove=s.obstacles.include([support])
  assert(Math.abs(separation(support,vec(.365,-6,0))-.2)<1e-8)
  assert(Math.abs(separation(support,vec(0,-6,1.76))-.26)<1e-8)
  assert(separation(support,vec(0,-6,0))<0)
  const p=sweep(s,vec(2,-6,0),vec(-5,0,0))
  assert(p.x>=.455-1e-6 && p.x<.456)
  assert(unobstructed(s,vec(1,-6,1.9),vec(-1,-6,1.9),.29))
  remove()
  assert.equal(s.obstacles.size,0)
})

test('wide swimming envelopes include the unpadded part of neighbouring bins on every axis',()=>{
  const sea={floor:()=>-90,surface:0,obstacles:new Obstacles()}
  for(const axis of ['x','y','z'] as const) for(const s of [-1,1]) {
    const start=vec(0,-24,0)
    start[axis]-=s*4
    const edge={...start},center={...start},travel=vec()
    edge[axis]+=s*3.93
    center[axis]+=s*6.48
    travel[axis]=s*6
    assert(free(sea,edge,2.72))
    const post=block(center,vec(.2,.2,.2))
    const off=sea.obstacles.include([post])
    assert(free(sea,edge,.29))
    assert(!free(sea,edge,2.72))
    assert(Math.abs(sea.obstacles.clearance(edge,2.72)-2.35)<1e-8)
    const p=sweep(sea,start,travel,2.72)
    assert(free(sea,p,2.72))
    assert(Math.abs(separation(post,p)-2.72)<.012)
    off()
    assert(free(sea,edge,2.72))
  }
})

test('a slanting seam permits forward motion without exceeding the requested step',()=>{
  const sea=space(),start=vec(0,-5,0),r=vec(.7099,.7099,.7099)
  const a=ellipsoid(vec(.6,-5,.8),r),b=ellipsoid(vec(0,-4.4,.8),r)
  for(const pair of [[a,b],[b,a]]) {
    const release=sea.obstacles.include(pair)
    assert(free(sea,start,.29))
    assert.deepEqual(sweep(sea,start,vec()),start)
    const step=.035
    const q=sweep(sea,start,vec(0,0,step))
    assert(q.z>.005 && q.x<0 && q.y<start.y)
    assert(Math.hypot(q.x,q.y-start.y,q.z)<=step+1.e-10)
    assert(free(sea,q,.29))
    assert(separation(a,q)>=.29 && separation(b,q)>=.29)
    release()
  }
})

test('early exits preserve the nearest surface in either order, including inside and at ties',()=>{
  const solids=[
    beam(vec(-1,0,0),vec(1,0,0),.47),
    facet(vec(-1,-.25,-1),vec(.4,.32,1),vec(1,.23,-1)),
    beam(vec(0,0,0),vec(.34,-.8,.4),.47),
    beam(vec(.72,.7,-.22),vec(.72,.7,-.22),.285),
    facet(vec(.1,-1,.15),vec(.1,1,.15),vec(.1,-1,-.21)),
    facet(vec(),vec(),vec()),
  ]
  const field=new Obstacles()
  for(const items of [solids,[...solids].reverse()]) {
    const release=field.include(items)
    for(let i=0;i<1100;i++) {
      const radius=i%11===0?3.4:2,host=i%5===0?items[i%items.length].p:undefined
      const q=i<40?vec(0,.47+(i-20)*Number.EPSILON,0):
        vec(1.85*Math.sin(i),1.89*Math.cos(.71*i),1.8*Math.sin(i*5.36))
      const full=items.filter(s=>s.p!==host).map(s=>separation(s,q))
      assert.equal(field.clearance(q,radius,host),Math.min(radius,...full))
    }
    release()
    assert.equal(field.bins.size,0)
  }
})
