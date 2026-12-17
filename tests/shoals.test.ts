import assert from 'node:assert/strict'
import { test } from 'node:test'
import { STRIDE } from '../src/geometry/mesh.ts'
import { lag, seat } from '../src/world/lag.ts'
import { habitat, naturalBed, runnel, seedKey, TILE } from '../src/world/ocean.ts'
import { hardBottom } from '../src/world/shoals.ts'
import { terrain } from '../src/world/terrain.ts'

const seed=seedKey('Aqunopia'),bed=naturalBed(seed)

test('shallow bed shares its geology at metre crossings and on the survey grid',()=>{
  for(const [i,j] of [[-1,-1],[0,0],[19,5],[36,-2],[-722_039,201_381]]) {
    const {vertices:base}=terrain(seed,bed,i,j,0)
    for(let lod=1;lod<=3;lod++) {
      const {vertices:v}=terrain(seed,bed,i,j,lod)
      const side=TILE/(1<<(lod-1))+1
      for(let k=0;k<side*side*STRIDE;k+=STRIDE){
        const [x,y,z]=v.subarray(k,k+3)
        const value=hardBottom(seed,i*TILE+x,j*TILE+z,y)
        assert(value>=0 && value<=1)
        assert.equal(v[k+8],Math.fround(value))
        assert.equal(v[k+8],base[2*(x+z*(2*TILE+1))*STRIDE+8])
      }
    }
  }
})

test('the sandy cut separates two consolidated banks, absent in cold and dark water',()=>{
  let banks=0,stone=0,cut=0,sand=0
  for(let x=-16;x<16;x++) for(let z=-25;z<=10;z++){
    const d=Math.abs(runnel(seed,x,z))
    const weight=hardBottom(seed,x,z,bed(x,z))
    if(d<1.5){cut++;sand+=1-weight}
    if(d>5){banks++;stone+=weight}
    assert.equal(hardBottom(seed,x,z,-44),0)
  }
  assert(sand/cut>.94 && stone/banks>.54)
  assert(habitat(seed,-1548,694,-8).cold>.95)
  assert.equal(hardBottom(seed,-1548,694,-8),0)
})

test('shell hash only accumulates on mobile sediment',()=>{
  let count=0
  for(let i=-3;i<=3;i++) for(let j=-5;j<=2;j++) {
    const base=terrain(seed,bed,i,j,0,4)
    for(const {p} of lag(seed,base,i,j,4)){
      assert(seat(base,p.x-i*4,p.z-j*4,4).bank<.35)
      count++
    }
  }
  assert(count>0)
})
