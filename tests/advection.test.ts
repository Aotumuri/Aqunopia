import test from 'node:test'
import assert from 'node:assert/strict'
import { mix, vec } from '../src/core/math.ts'
import { current } from '../src/world/ocean.ts'
import { DriftField, suspension } from '../src/render/advection.ts'

function field(data:DriftField,k:number,dx:number,dz:number) {
  const {origin,knots}=data
  const u=origin[3*k]+dx*origin[3*k+2],v=origin[3*k+1]+dz*origin[3*k+2]
  const i=Math.floor(u),j=Math.floor(v)
  assert(i>=0 && i<2 && j>=0 && j<2)
  const fade=(f:number)=>f*f*f*(f*(f*6-15)+10)
  const a=k*9+i+j*3
  const sample=(p:number)=>mix(knots[p],knots[p+3],fade(v-j))
  return mix(sample(a),sample(a+1),fade(u-i))
}

test('the current at a suspended grain agrees across knots, eye height, rebase, seed and time',()=>{
  const lattice=new DriftField()
  for(const x of [0,-40,69.999,70,-140,2048.01,-2047.998,2**37+.25]) {
    for(const seed of [51,147,51]) for(const d of [-16,0,15.999]) {
      const z=-x*.51
      const y=-73
      for(const time of [0,49.5,65536,1.9e6]) {
        lattice.sample(seed,vec(x,y+d,z),time)
        const a=lattice.phase[0]+3.6*field(lattice,0,d,-d)
        const v=.2+.13*field(lattice,1,d,-d)+.08*Math.sin(lattice.phase[1]+.2*y)
        const up=.034*Math.cos(lattice.phase[2]+d*.23-d*.12)
        const expected=current(seed,x+d,z-d,y,time)
        assert(Math.hypot(v*Math.cos(a)-expected.x,up-expected.y,v*Math.sin(a)-expected.z)<.000004)
      }
    }
  }
})

test('the extra layer follows canopy or depth continuously and fits its index lane',()=>{
  assert.equal(suspension(12,.88,0),0)
  assert.equal(suspension(12,.7,.6),2.4)
  assert(suspension(200,.26,0)<suspension(200,.59,0))
  let last=0
  for(let d=0;d<192;d+=.01) {
    const next=suspension(d,1,0)
    assert(next>=last && next-last<.0035)
    assert((1+next)*3000<131072)
    last=next
  }
})
