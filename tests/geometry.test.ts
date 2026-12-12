import { test } from 'node:test'
import assert from 'node:assert/strict'
import { STRIDE, validate, Mat, Mesh } from '../src/geometry/mesh.ts'
import { band, bevel, oval } from '../src/geometry/shapes.ts'
import { vec } from '../src/core/math.ts'
import { terrain } from '../src/world/terrain.ts'
import { naturalBed, TILE } from '../src/world/ocean.ts'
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
