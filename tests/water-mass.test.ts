import { test } from 'node:test'
import assert from 'node:assert/strict'
import { vec } from '../src/core/math.ts'
import { ground } from '../src/world/ground.ts'
import { waterColumn } from '../src/world/kelp.ts'
import { MAX_COORD, naturalBed, OFFICIAL, seedKey } from '../src/world/ocean.ts'
import { WaterMass, columnPitch, columnWidth as n } from '../src/world/water-mass.ts'

test('water cells match the collision bed after crossing a row, a corner or a wave origin',()=>{
  const seed=seedKey(OFFICIAL),bed=naturalBed(seed),floor=ground(bed)
  const field=new WaterMass(seed,bed)
  for(const [x,z] of [[4,-78],[11,-83],[15,-85],[1,-78],[-8,-65],
    [2047,0],[2054,-6],[MAX_COORD-.125,-MAX_COORD+1],[0,0]]){
    const state=field.follow(vec(x,-5,z))
    assert.equal(state.data.length,n*n)
    for(let j=0;j<n;j++) for(let i=0;i<n;i++){
      const p=vec(state.x+(i-(n-1)/2)*columnPitch,0,state.z+(j-(n-1)/2)*columnPitch)
      const expected=waterColumn(seed,p,floor)
      assert(Math.abs(expected-state.data[j*n+i]/255)<=.5/255)
    }
  }
})

test('a fixed grid never rebuilds for depth and only new cells consult the bed',()=>{
  const seed=seedKey('Fathom'),bed=naturalBed(seed)
  let calls=0
  const mass=new WaterMass(seed,(x,z)=>{calls++;return bed(x,z)})
  const at=vec(368,-4,288)
  const buffer=mass.follow(at).data
  const full=calls
  assert(full>0)
  assert.equal(mass.follow(vec(at.x-.01,-86,at.z+.5)).data,buffer)
  assert.equal(mass.revision,1)
  assert.equal(calls,full)
  mass.follow(vec(at.x+columnPitch,-12,at.z))
  assert(calls>full && calls<=full+Math.ceil(full/n))
  assert.notEqual(mass.data,buffer)
  mass.follow(at)
  assert.equal(mass.data,buffer)
  assert.equal(mass.revision,3)
  assert.deepEqual(mass.data,new WaterMass(seed,bed).follow(at).data)
})

test('every segment midpoint fits with a full bilinear footprint',()=>{
  const last=96*7/8
  assert(last+columnPitch/2<columnPitch*(n-1)/2)
  const eye=vec(18,-18,-97)
  const view=(key:string)=>{
    const seed=seedKey(key)
    return new WaterMass(seed,naturalBed(seed)).follow(eye)
  }
  assert.notDeepEqual(view(OFFICIAL).data,view('Tide').data)
})
