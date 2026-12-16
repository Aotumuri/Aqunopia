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
  link.username = link.password = ''
  return link.href
}

export function readLink(hash: string): Link | undefined {
  if (!hash || hash==='#') return
  // Reject malformed UTF-8 before forgiving form decoding can silently
  // replace part of a seed and open a different world.
  try { decodeURIComponent(hash) } catch { throw new Error('invalid') }
  const q = new URLSearchParams(hash.startsWith('#') ? hash.slice(1) : hash)
  const seed = q.get('seed')?.trim().normalize('NFC')
  if(q.get('v')!==String(GENERATION) || !seed || seed.length>96 || /[\x00-\x1f]/.test(seed))
    throw new Error('version')
  for(const key of ['v','seed','x','y','z']) if(q.getAll(key).length>1) throw new Error('invalid')
  const values = ['x','y','z'].map(k=>q.get(k))
  if(values.every(v=>v===null)) return {seed,target:null}
  if(values.some(v=>!v?.trim())) throw new Error('invalid')
  const [x,y,z] = values.map(Number)
  return {seed,target:location({x,y,z})}
}

// Parse a portable fragment or a web address as data. No fetch or
// navigation to the sender's host is needed to use a shared location.
export function invitation(value:string) {
  const raw=value.trim()
  let hash=raw
  if(!raw.startsWith('#')) {
    if(!/^https?:\/\//i.test(raw)) throw new Error('invalid')
    const url=new URL(raw)
    if(url.username || url.password) throw new Error('invalid')
    hash=url.hash
  }
  const link=readLink(hash)
  if(!link) throw new Error('invalid')
  return link
}
