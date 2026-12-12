import { clamp, mix, TAU } from '../core/math.ts'
import { random } from '../core/random.ts'

// One tileable texture. RG store independent octave fields for surface normals,
// B a warped cellular focus pattern, A fine grain for stone, sand and scales.
export function waterTexture(gl: WebGL2RenderingContext) {
  const n = 256
  const pixels = new Uint8Array(n*n*4)
  const rng = random(60021)
  const lattice = Float32Array.from({ length: n*n },rng)
  function base(x: number, z: number, size: number) {
    const a = Math.floor(x), b = Math.floor(z), m = size-1
    const u = x-a, v = z-b
    const i = (a&m), j = ((a+1)&m), k = (b&m)*n, l = ((b+1)&m)*n
    return mix(mix(lattice[k+i],lattice[k+j],u*u*(3-2*u)),
      mix(lattice[l+i],lattice[l+j],u*u*(3-2*u)), v*v*(3-2*v))
  }
  function field(u: number, v: number) {
    return base(u*8,v*8,8)*.52 + base(u*16,v*16,16)*.247 +
      base(u*32,v*32,32)*.127 + base(u*64,v*64,64)*.07 + base(u*128,v*128,128)*.036
  }
  function focus(x: number,z: number) {
    let a = 9, b = 9
    const ix = Math.floor(x), iz = Math.floor(z)
    for (let i = ix-1; i <= ix+1; i++) for (let j = iz-1; j <= iz+1; j++) {
      const k = (i & 7) + (j & 7) * 8
      const dx = x - i - lattice[k]*.88, dz = z - j - lattice[k+78]*.88
      const d = dx*dx + dz*dz
      if (d < a) { b = a; a = d }
      else if (d < b) b = d
    }
    return Math.exp(-10 * (Math.sqrt(b) - Math.sqrt(a)))
  }
  for (let j = 0; j < n; j++) for (let i = 0; i < n; i++) {
    const u = i/n, v = j/n, k = (j*n+i)*4
    const r = field(u,v), g = field(v+.37, u+.12)
    pixels[k] = clamp(r)*255
    pixels[k+1] = clamp(g)*255
    pixels[k+2] = focus(u*8+(r-.5)*.77+.09*Math.sin(TAU*3*v), v*8+(g-.5)*.77)*255
    pixels[k+3] = lattice[k>>2]*255
  }
  const tex = gl.createTexture()!
  gl.bindTexture(gl.TEXTURE_2D,tex)
  gl.texImage2D(gl.TEXTURE_2D,0,gl.RGBA,n,n,0,gl.RGBA,gl.UNSIGNED_BYTE,pixels)
  gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_MAG_FILTER,gl.LINEAR)
  gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_MIN_FILTER,gl.LINEAR_MIPMAP_LINEAR)
  gl.generateMipmap(gl.TEXTURE_2D)
  return tex
}
