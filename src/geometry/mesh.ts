import { add, clamp, cross, scale, sub, unit, vec, type Color, type Vec } from '../core/math.ts'

// Keep this layout aligned with the vertex shader. Model space stays close to zero.
export const STRIDE = 14
export const Mat = {
  sand: 0, stone: 1, coral: 2, leaf: 3, shell: 4, skin: 5, fin: 6, eye: 7,
  wing: 8, mantle: 9, porcelain: 10, metal: 11, patina: 12, pearl: 13,
  glass: 14, fabric: 15, plankton: 16, reed: 17, fluke: 18, pack: 19, grass: 20, carbonate: 21, grit: 22,
  plume: 23, fragment: 24, valve: 25, rim: 26,
  folds: 27, whorl: 28, nodule: 29, silt: 30, crust: 31, hydroid: 32,
} as const

export interface Geometry {
  castShadow?: boolean
  school?: boolean
  vertices: Float32Array
  indices: Uint32Array
}

export class Mesh {
  vertices: number[] = []
  indices: number[] = []

  get count() { return this.vertices.length / STRIDE }

  vertex(p: Vec, n: Vec, color: Color, m: number, u = 0, v = 0, bend = 0, light = 1) {
    const i = this.count
    this.vertices.push(p.x,p.y,p.z, n.x,n.y,n.z, color[0],color[1],color[2], m,u,v,bend,light)
    return i
  }

  tri(a: number, b: number, c: number) {
    this.indices.push(a,b,c)
  }

  quad(a: number, b: number, c: number, d: number) {
    this.indices.push(a,b,c, a,c,d)
  }

  // Finite differences across the wrap avoid a lighting seam on closed skins.
  patch(nu: number, nv: number, point: (u: number, v: number) => Vec,
    color: Color | ((u: number,v: number) => Color), m: number, opts: PatchOptions = {}) {
    const base = this.count
    const points: Vec[] = []
    const cols = nu + 1
    for (let j = 0; j <= nv; j++) for (let i = 0; i <= nu; i++)
      points.push(point(i / nu,j / nv))

    for (let j = 0; j <= nv; j++) for (let i = 0; i <= nu; i++) {
      const u = i / nu, v = j / nv
      const k = j * cols + i
      const left = i ? k - 1 : opts.wrap ? k + nu - 1 : k
      const right = i < nu ? k + 1 : opts.wrap ? k - nu + 1 : k
      const du = sub(points[right], points[left])
      const dv = sub(points[j < nv ? k + cols : k], points[j ? k - cols : k])
      const n = unit(opts.flip ? cross(dv,du) : cross(du,dv))
      const c = typeof color === 'function' ? color(u,v) : color
      this.vertex(points[k], n, c, m, u, v, opts.bend?.(u,v) ?? 0, opts.light?.(u,v) ?? 1)
      if (i < nu && j < nv) {
        const a = base + k, b = a + 1, d = a + cols
        if (opts.flip) this.quad(a,d,d+1,b)
        else this.quad(a,b,d+1,d)
      }
    }
  }

  finish(): Geometry {
    return { vertices: new Float32Array(this.vertices), indices: new Uint32Array(this.indices) }
  }
}

export interface PatchOptions {
  wrap?: boolean
  flip?: boolean
  bend?: (u: number, v: number) => number
  light?: (u: number, v: number) => number
}

export function surface(mesh: Mesh, pts: Vec[], color: Color, mat: number, light = 1) {
  const n = unit(cross(sub(pts[1],pts[0]), sub(pts[2],pts[0])))
  const a = mesh.count
  pts.forEach((p, i) => mesh.vertex(p,n,color,mat,+(i === 1 || i === 2),+(i >= 2),0,light))
  for (let i = 1; i < pts.length-1; i++) mesh.tri(a,a+i,a+i+1)
}

export function translate(mesh: Mesh, start: number, origin: Vec, yaw: number, size = 1, pitch = 0) {
  const cp=Math.cos(pitch),sp=Math.sin(pitch)
  const c = Math.cos(yaw), s = Math.sin(yaw)
  const a = mesh.vertices
  for (let k = start * STRIDE; k < a.length; k += STRIDE) {
    for (let i = k; i <= k+3; i += 3) {
      // Local X first, then world Y, as in the instanced glTF path.
      if(pitch) {
        const y=a[i+1], z=a[i+2]
        a[i+1]=cp*y-sp*z
        a[i+2]=sp*y+cp*z
      }
      const x = a[i], z = a[i+2]
      a[i] = c*x + s*z
      a[i+2] = c*z - s*x
    }
    const p = add(origin, scale(vec(a[k],a[k+1],a[k+2]),size))
    a[k] = p.x
    a[k+1] = p.y
    a[k+2] = p.z
  }
}

export function validate(g: Geometry) {
  const n = g.vertices.length / STRIDE
  return n > 0 && Number.isInteger(n) && g.indices.length > 0 && g.indices.length % 3 === 0 &&
    g.vertices.every(Number.isFinite) && g.indices.every(i => i === clamp(i,0,n-1))
}
