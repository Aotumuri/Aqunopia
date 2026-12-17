import { clamp, smooth } from '../core/math.ts'
import { noise } from '../core/random.ts'
import { Mat, STRIDE, type Geometry } from '../geometry/mesh.ts'
import { shoals } from './shoals.ts'
import { STEP } from './ground.ts'
import { hardGround, thermalField, TILE, type Bed } from './ocean.ts'

export interface Terrain extends Geometry {
  lo: number
  hi: number
}

// A one-sample halo makes normals agree across independently produced tiles.
// Mesh x,z are local. The vertical datum remains absolute until draw submission.
export function terrain(seed: number, bed: Bed, tx: number, tz: number, lod: number, span=TILE): Terrain {
  const step = STEP * (1 << lod)
  const n = span / step, stride = n + 3, side = n+1
  const samples = new Float32Array(stride * stride)
  const ox = tx*span, oz = tz*span
  for (let z = -1; z <= n+1; z++) for (let x = -1; x <= n+1; x++)
    samples[(z+1)*stride+x+1] = bed(ox + x*step,oz + z*step)

  const vertices = new Float32Array((side*side + 4*side)*STRIDE)
  const indices = new Uint32Array((n*n + 4*n)*6)
  let lo = Infinity, hi = -Infinity, cursor = 0
  function quad(a: number,b: number,c: number,d: number) {
    indices[cursor++] = a
    indices[cursor++] = b
    indices[cursor++] = c
    indices[cursor++] = a
    indices[cursor++] = c
    indices[cursor++] = d
  }

  for (let j = 0; j <= n; j++) for (let i = 0; i <= n; i++) {
    const h = (j+1)*stride+i+1
    const y = samples[h], x = i*step, z = j*step
    lo = Math.min(lo,y)
    hi = Math.max(hi,y)
    const dx = (samples[h-1]-samples[h+1]) / (2*step)
    const dz = (samples[h-stride]-samples[h+stride]) / (2*step)
    const inv = 1/Math.sqrt(dx*dx+dz*dz+1)
    const v = j*side+i
    const k = v*STRIDE
    vertices[k] = x
    vertices[k+1] = y
    vertices[k+2] = z
    vertices[k+3] = dx*inv
    vertices[k+4] = inv
    vertices[k+5] = dz*inv
    // Store the local geology in the colour channels. The third holds
    // the shallow carbonate banks filled after the height pass.
    if(y< -45) {
      vertices[k+6] = hardGround(seed,ox+x,oz+z)
      vertices[k+7] = thermalField(seed,ox+x,oz+z,-y)
    }
    vertices[k+9] = Mat.sand
    vertices[k+10] = noise(seed+92,ox+x,oz+z,6.8)
    vertices[k+11] = smooth(.97,.54,inv)
    const concave = (samples[h-1]+samples[h+1]+samples[h-stride]+samples[h+stride]-4*y)/step
    vertices[k+13] = clamp(1-.36*concave,.59,1.1)
    if (i<n && j<n) quad(v, v+side, v+side+1, v+1)
  }

  if(hi> -44) shoals(seed,vertices,n,step,ox,oz)

  // Overlap only below the surface, so different sampling densities leave no sky cracks.
  let lower = side*side
  for (const [first,delta] of [[0,1],[n,side],[side*side-1,-1],[n*side,-side]]) {
    for (let i = 0; i <= n; i++,lower++) {
      const v = first + i*delta, k = lower*STRIDE
      vertices.copyWithin(k,v*STRIDE,(v+1)*STRIDE)
      vertices[k+1] -= 1 + 4*step
      vertices[k+13] *= .65
      if (i<n) quad(v,v+delta,lower+1,lower)
    }
  }
  return { vertices, indices, lo, hi }
}
