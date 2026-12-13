import type { Bed } from './ocean.ts'

// The finest rendered mesh and the collision surface use this exact diagonal.
// A tiny direct-mapped cache serves overlapping foot and feeler queries.
export const STEP = .5

export function ground(bed: Bed, reuse = true): Bed {
  const vertex = reuse ? cached(bed) : (i: number, j: number) => bed(i * STEP, j * STEP)
  return (x, z) => {
    const i = Math.floor(x / STEP), j = Math.floor(z / STEP)
    const u = x / STEP - i, v = z / STEP - j
    const a = vertex(i,j), b = vertex(i+1,j+1)
    return u >= v
      ? a * (1-u) + vertex(i+1,j) * (u-v) + b * v
      : a * (1-v) + vertex(i,j+1) * (v-u) + b * u
  }
}

function cached(bed: Bed) {
  const n = 128, size = n * n
  const keyX = new Float64Array(size).fill(NaN)
  const keyZ = new Float64Array(size)
  const value = new Float64Array(size)
  return (i: number, j: number) => {
    const k = (i & (n - 1)) + (j & (n - 1)) * n
    if (keyX[k] === i && keyZ[k] === j) return value[k]
    keyX[k] = i
    keyZ[k] = j
    return value[k] = bed(i * STEP, j * STEP)
  }
}
