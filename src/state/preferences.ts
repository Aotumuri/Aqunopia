import { settings, type Options } from './session.ts'
import type { Quality } from '../render/quality.ts'

const key = 'aqunopia.preferences.1'
const limits = {
  ratio:[.5,2],reach:[65,226],density:[.3,1],population:[.32,1],dust:[0,3000],
} as const satisfies Record<Exclude<keyof Quality,'rays'|'detail'>,readonly [number,number]>

function within(value: unknown, lo: number,hi: number): value is number {
  return typeof value==='number' && value>=lo && value<=hi
}

export function preferences(language: string, raw?: string|null): Options {
  const o=settings(language)
  if(!raw) return o
  try {
    const p=JSON.parse(raw)
    if(p.language==='en' || p.language==='ja') o.language=p.language
    if(['low','medium','high','ultra','auto'].includes(p.tier)) o.tier=p.tier
    if(within(p.volume,0,1)) o.volume=p.volume
    if(within(p.sensitivity,.2,2.4)) o.sensitivity=p.sensitivity
    if(within(p.fov,45,97)) o.fov=p.fov
    for(const name of ['gentle','water','voices','score','effects','cues'] as const)
      if(typeof p[name]==='boolean') o[name]=p[name]
    for(const name of Object.keys(limits) as (keyof typeof limits)[]) {
      const [lo,hi]=limits[name]
      if(within(p.tuning?.[name],lo,hi)) o.tuning[name]=p.tuning[name]
    }
    for(const key of ['rays','detail'] as const)
      if(typeof p.tuning?.[key]==='boolean') o.tuning[key]=p.tuning[key]
  } catch { /* Use defaults for unreadable settings. */ }
  // Sound always needs a fresh gesture in this tab.
  return o
}

export function loadOptions() {
  try { return preferences(navigator.language,localStorage.getItem(key)) }
  catch { return settings(navigator.language) }
}
export function remember(o: Options) {
  try { localStorage.setItem(key,JSON.stringify({...o,sound:false})) }
  catch { /* The current tab still has its settings. */ }
}
