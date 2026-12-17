import { test } from 'node:test'
import assert from 'node:assert/strict'
import { vec } from '../src/core/math.ts'
import { collect, type Light } from '../src/render/lights.ts'
import { beamWeight } from '../src/render/sunbeams.ts'
import { lattice, pathLimit, withinRange } from '../src/render/volume.ts'

function field(x:number):Light[] {
  return [
    {p:vec(x,11,7),reach:20,color:[.17,.5,1],indirect:true},
    {p:vec(x+10,11,7),reach:10,color:[.86,.3,.1],indirect:true},
  ]
}

test('world-aligned scattered light is order independent and clamps to darkness at every edge',()=>{
  assert.equal(lattice([]),undefined)
  const sources=field(0)
  const grid=lattice(sources)!
  assert.equal(collect(sources,vec()).length,0)
  assert.deepEqual(lattice(sources.reverse())!.data,grid.data)
  assert.deepEqual(lattice(field(2**34))!.data,grid.data)
  const {width:w,height:h,depth:d,data}=grid
  const value=(i,j,k,c)=>data[((k*h+j)*w+i)*4+c]
  for(let i=0;i<w;i++) for(let j=0;j<h;j++) for(let k=0;k<d;k++)
    if(!i || !j || !k || i===w-1 || j===h-1 || k===d-1)
      for(let c=0;c<3;c++) assert.equal(value(i,j,k,c),0)
  assert(value(9,9,9,2)>value(9,9,9,1))
  assert(value(13,9,9,0)>value(9,9,9,0))
})

test('large spans keep bounded storage and additive values saturate safely',()=>{
  const f=field(19)
  const wide=lattice([...f,...field(99999)])!
  assert(wide.width<=128 && wide.height<=128 && wide.depth<=128)
  const bright=lattice(Array(30).fill(f[0]))!.data
  assert(bright.includes(255))
})

test('directed spill favours the forward half without changing the bounds',()=>{
  const [source]=field(0)
  const grid=lattice([{...source,aim:vec(10,11,7)}])
  const {data,width,height}=grid
  const at=(x:number)=>data[4*((height*9+9)*width+x)+2]
  assert(at(11)>at(7))
  assert(at(7)>0)
  assert.equal(at(0),0)
  assert.equal(at(width-1),0)
})

test('solar integration fades in unfrozen water before the last directional map',()=>{
  assert.equal(beamWeight(.61,1,0),1)
  assert.equal(beamWeight(7,.065,0),0)
  assert.equal(beamWeight(7,1,1),0)
  assert(beamWeight(65,1,0)>.5)
  assert.equal(beamWeight(85,1,0),0)
  for(const path of [
    (u:number)=>beamWeight(u*91,1,0),
    (u:number)=>beamWeight(1,1-u,0),
    (u:number)=>beamWeight(1,1,u),
  ]) {
    let previous=path(0)
    for(let i=1;i<=512;i++) {
      const w=path(i/512)
      assert(w>=0 && w<=previous && previous-w<.01)
      previous=w
    }
  }
})

test('a finite aperture keeps its shape when reversed or translated',()=>{
  function cone(direction:number,x=0) {
    const [source]=field(x)
    return lattice([{...source,aim:vec(x+direction*10,11,7),halfAngle:.32}])!
  }
  const grid=cone(1)
  assert.deepEqual(grid.data,cone(1,2**34).data)
  const reverse=cone(-1)
  const {data,width:w,height:h}=grid
  const at=(x:number,y:number,z:number)=>4*((z*h+y)*w+x)+2
  assert(data[at(12,9,9)]>0)
  assert(data[at(12,9,9)]>data[at(12,10,9)])
  assert.equal(data[at(12,12,9)],0)
  for(let i=0;i<w;i++) {
    if(i<9) assert.equal(data[at(i,9,9)],0)
    assert.equal(data[at(i,9,9)],reverse.data[at(w-1-i,9,9)])
  }
})

test('approach activates a complete grid and departure allows a short return',()=>{
  const sources=field(0)
  const reach=124
  const x=reach*pathLimit+20
  const sees=(d:number,active=false)=>withinRange(sources,vec(x+d,11,7),reach,active)
  assert(!withinRange([],vec(),reach,true))
  assert(sees(5))
  assert(!sees(10))
  assert(sees(10,true))
  assert(!sees(20,true))
  assert(withinRange([...field(1000),...sources],vec(),reach,false))
  assert(!withinRange(sources,vec(0,228,0),reach,true))
})

test('cropped rows match a full grid through the last nonzero rounding step',()=>{
  for(const aim of [undefined,vec(2,3,6)]) {
    for(const reach of [2.5,9.88,24.137]) {
      const color:[number,number,number]=[.5/114,.033,.61]
      const {data,width:w,height:h,depth:d,cell,origin}=lattice([{p:vec(),reach,color,aim}])!
      for(let i=0;i<w;i++) for(let j=0;j<h;j++) for(let k=0;k<d;k++) {
        const x=origin.x+(i+.5)*cell,y=origin.y+(j+.5)*cell,z=origin.z+(k+.5)*cell
        const range=x*x+y*y+z*z
        const t=range/(reach*reach)
        const cosine=Math.max(0,(2*x+3*y+6*z)/7)/Math.sqrt(range+.36*cell*cell)
        const gain=aim ? .707+1.46*cosine**4 : 1
        const energy=t<1 ? 114*(1-t)**2*gain/(1+6.7*t) : 0
        const offset=4*((k*h+j)*w+i)
        for(let c=0;c<3;c++) assert.equal(data[offset+c],Math.round(color[c]*energy))
      }
    }
  }
  const quiet=lattice([{p:vec(),reach:10,color:[.499/114,0,0]}])!
  assert(!quiet.data.some(Boolean))
})
