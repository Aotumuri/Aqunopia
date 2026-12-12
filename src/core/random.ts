import { mix } from './math.ts'

// No mutable global PRNG. A failed sample can only affect its own local stream.
export function scramble(n: number) {
  n = Math.imul(n ^ (n >>> 16), 0x7feb352d)
  n = Math.imul(n ^ (n >>> 15), 0x846ca68b)
  return (n ^ (n >>> 16)) >>> 0
}

export function hashSeed(value: string) {
  let h = 2166136261
  for (const byte of new TextEncoder().encode(value.normalize('NFC'))) h = Math.imul(h ^ byte, 16777619)
  return scramble(h)
}

function fold(n: number) {
  const high = Math.floor(n / 4294967296)
  return (n | 0) ^ Math.imul(high, 0x6c8e9cf5)
}

export function cell(seed: number, x: number, z: number, domain = 0) {
  return scramble(seed ^ Math.imul(fold(x), 0x9e3779b1) ^ Math.imul(fold(z), 0x1f123bb5) ^
    Math.imul(domain, 0x5bd1e995))
}

export function random(seed: number) {
  return () => {
    seed = (seed + 0x9e3779b9) | 0
    return scramble(seed) / 4294967296
  }
}
export type Random = ReturnType<typeof random>

function fade(x: number) { return x * x * x * (10 + x * (-15 + x * 6)) }

// Value noise in [-1,1]. The quintic join keeps slope and curvature continuous.
export function noise(seed: number, x: number, z: number, size: number) {
  x /= size
  z /= size
  const i = Math.floor(x), j = Math.floor(z)
  const u = fade(x - i), v = fade(z - j)
  const a = mix(cell(seed, i, j), cell(seed, i + 1, j), u)
  const b = mix(cell(seed, i, j + 1), cell(seed, i + 1, j + 1), u)
  return mix(a, b, v) / 2147483648 - 1
}
