export type Vec = { x: number, y: number, z: number }
export type Color = readonly [number, number, number]
export const vec = (x = 0, y = 0, z = 0): Vec => ({ x, y, z })
export const add = (a: Vec, b: Vec): Vec => vec(a.x + b.x, a.y + b.y, a.z + b.z)
export const sub = (a: Vec, b: Vec): Vec => vec(a.x - b.x, a.y - b.y, a.z - b.z)
export const scale = (a: Vec, f: number) => vec(a.x * f, a.y * f, a.z * f)
export const offset = (a: Vec, x: number, y: number, z: number) => vec(a.x + x, a.y + y, a.z + z)
export const madd = (a: Vec, b: Vec, f: number) => vec(a.x + f * b.x, a.y + f * b.y, a.z + f * b.z)
export const dot = (a: Vec, b: Vec) => a.x * b.x + a.y * b.y + a.z * b.z
export const cross = (a: Vec, b: Vec) =>
  vec(a.y * b.z - a.z * b.y, a.z * b.x - a.x * b.z, a.x * b.y - a.y * b.x)
export const length = (a: Vec) => Math.hypot(a.x, a.y, a.z)
export const unit = (a: Vec) => scale(a, 1 / (length(a) || 1))
export const dist2 = (a: Vec, b: Vec) => (a.x - b.x) ** 2 + (a.y - b.y) ** 2 + (a.z - b.z) ** 2
export const distance = (a: Vec, b: Vec) => Math.sqrt(dist2(a, b))
export const clamp = (n: number, lo = 0, hi = 1) => Math.max(lo, Math.min(hi, n))
export const mix = (a: number, b: number, t: number) => a + (b - a) * t
export const lerp = (a: Vec, b: Vec, t: number) => vec(mix(a.x,b.x,t), mix(a.y,b.y,t), mix(a.z,b.z,t))
export const tint = (a: Color, f: number): Color => [a[0] * f, a[1] * f, a[2] * f]
export function smooth(lo: number, hi: number, x: number) {
  const t = clamp((x - lo) / (hi - lo))
  return t * t * (3 - 2 * t)
}
export const PI = Math.PI
export const TAU = PI * 2
export const radians = PI / 180
export const wrap = (n: number, period: number) => n - Math.floor(n / period) * period
export const turn = (from: number, to: number) => wrap(to - from + PI, TAU) - PI
export const ease = (rate: number, dt: number) => 1 - Math.exp(-rate * dt)
export const UP = vec(0, 1, 0)
export const look = (yaw: number, pitch = 0) =>
  vec(Math.sin(yaw) * Math.cos(pitch), Math.sin(pitch), -Math.cos(yaw) * Math.cos(pitch))
export const heading = (a: Vec) => Math.atan2(a.x, -a.z)
export const inclination = (a: Vec) => Math.atan2(a.y, Math.hypot(a.x, a.z))
