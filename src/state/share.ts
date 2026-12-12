import { GENERATION } from '../world/ocean.ts'
import type { Vec } from '../core/math.ts'
import { location } from './validate.ts'

export interface Link { seed: string, target: Vec | null }

export function share(url: string, seed: string, p?: Vec) {
  const link = new URL(url)
  const q = new URLSearchParams({v:String(GENERATION),seed})
  if(p) for(const axis of ['x','y','z'] as const) q.set(axis,p[axis].toFixed(2))
  link.hash = q.toString()
  link.search = ''
  return link.href
}

export function readLink(hash: string): Link | undefined {
  if (!hash || hash==='#') return
  const q = new URLSearchParams(hash.startsWith('#') ? hash.slice(1) : hash)
  const seed = q.get('seed')?.trim().normalize('NFC')
  if(q.get('v')!==String(GENERATION) || !seed || seed.length>96 || /[\x00-\x1f]/.test(seed))
    throw new Error('version')
  const values = ['x','y','z'].map(k=>q.get(k))
  if(values.every(v=>v===null)) return {seed,target:null}
  if(values.some(v=>!v?.trim())) throw new Error('invalid')
  const [x,y,z] = values.map(Number)
  return {seed,target:location({x,y,z})}
}
