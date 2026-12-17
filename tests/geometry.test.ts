import { test } from 'node:test'
import assert from 'node:assert/strict'
import { STRIDE, validate, Mat, Mesh } from '../src/geometry/mesh.ts'
import { band, bevel, oval } from '../src/geometry/shapes.ts'
import { dot, sub, unit, vec } from '../src/core/math.ts'
import { terrain } from '../src/world/terrain.ts'
import { habitat, naturalBed, TILE } from '../src/world/ocean.ts'
import { STEP } from '../src/world/ground.ts'

test('every same-LOD tile shares elevation, normal and shading across both axes', () => {
  for (const [x,z] of [[-2,-1],[0,0],[19,-24],[23_456_789,-100_000_003]]) {
    for (let level = 0; level <= 3; level++) {
      const n = TILE / (STEP * (1 << level))
      const tile = (i: number,j: number) => terrain(239,naturalBed(239),i,j,level)
      const a = tile(x,z), b = tile(x+1,z), c = tile(x,z+1)
      assert(validate(a))
      const sample = (g: typeof a, i: number,j: number) => {
        const k = (i + j*(n+1)) * STRIDE
        return [g.vertices[k+1],...g.vertices.slice(k+3,k+STRIDE)]
      }
      for (let i = 0; i <= n; i++) {
        assert.deepEqual(sample(a,n,i),sample(b,0,i))
        assert.deepEqual(sample(a,i,n),sample(c,i,0))
      }
    }
  }
})

test('closed surfaces have finite normals and valid indices', () => {
  const mesh = new Mesh()
  band(mesh,vec(),1,.2,.3,[1,1,1],Mat.pearl)
  bevel(mesh,vec(),vec(0,3,0),.2,[1,1,1],Mat.stone)
  oval(mesh,vec(),vec(1,2,3),[1,1,1],Mat.shell)
  assert(validate(mesh.finish()))
})

test('coincident caps preserve tapered section widths and unit normals in every direction',()=>{
  for(const b of [vec(0,4,0),vec(0,-3,0),vec(3,0,0),vec(0,0,2),vec(-3,-7,1)]) {
    const mesh=new Mesh()
    bevel(mesh,vec(),b,.36,[1,1,1],Mat.stone,12,.11)
    const {vertices:v}=mesh.finish(),axis=unit(b)
    const widths=[.0001,.36*.86,.36,.11,.11*.86,.0001]
    for(let i=0;i<v.length;i+=STRIDE) {
      const p=vec(v[i],v[i+1],v[i+2]),t=dot(p,axis)
      const radial=sub(p,vec(axis.x*t,axis.y*t,axis.z*t))
      const width=widths[Math.floor(i/STRIDE/13)]
      assert(Math.abs(Math.sqrt(dot(radial,radial))-width)<1e-6)
      assert(Math.abs(Math.hypot(v[i+3],v[i+4],v[i+5])-1)<1e-6)
    }
  }
})

test('local deep bed fields agree with habitat at every reduction',()=>{
  for(const [seed,i,j] of [[101,12,-15],[819,-91,123],[5,3_104_651,-1]]) {
    const ox=i*TILE,oz=j*TILE
    const bed=(x:number,z:number)=>-100-5*(x-ox)-4*(z-oz)
    for(let level=0;level<=3;level++) {
      const {vertices:v}=terrain(seed,bed,i,j,level)
      const n=TILE/(STEP*(1<<level))
      for(let k=0;k<STRIDE*(n+1)**2;k+=STRIDE) {
        const site=habitat(seed,ox+v[k],oz+v[k+2],v[k+1])
        assert.equal(v[k+6],Math.fround(site.rock))
        assert.equal(v[k+7],Math.fround(site.heat))
      }
    }
  }
})
