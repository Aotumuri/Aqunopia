import type { Entry } from '../state/session.ts'
import { seaLevel } from '../world/ocean.ts'
import type { Host } from './actions.ts'
import { el } from './dom.ts'
import { icon } from './icons.ts'
import { nameOf } from './names.ts'

export const coordinate=(v:number)=>v.toFixed(1).replace(/^-0\.0$/,'0.0')

export function coordinates(n: {x:number,y:number,z:number}) {
  return [n.x,n.y,n.z].map(coordinate).join('  /  ')
}

// An observation is fixed to its own water level and world clock.
// A later visit or a pause in a different world cannot move the reading.
export function reading(entry:Entry) {
  const seconds=Math.floor(entry.time)
  const clock=[Math.floor(seconds/3600),Math.floor(seconds/60)%60,seconds%60]
    .map(v=>String(v).padStart(2,'0')).join(':')
  return {depth:coordinate(seaLevel(entry.time)-entry.p.y)+' m',clock,position:coordinates(entry.p)}
}

export function imprint(host:Host,e:Entry) {
  const values=reading(e)
  const readout=el('span','imprint')
  const depth=el('span','dip',values.depth)
  depth.prepend(icon('descend'))
  depth.setAttribute('aria-label',host.tr('depth')+' '+values.depth)
  const time=el('span','stamp',values.clock)
  time.prepend(icon('clock'))
  time.setAttribute('aria-label',host.tr('elapsed')+' '+values.clock)
  const point=el('span','point',values.position)
  point.prepend(icon('marker'))
  point.setAttribute('aria-label',host.tr('position')+' '+values.position)
  for(const field of [depth,time,point]) {
    field.setAttribute('role','img')
    field.title=field.getAttribute('aria-label')!
    readout.append(field)
  }
  return readout
}

export function photograph(host: Host,e:Entry,full=false) {
  const frame=el('span','negative')
  const image=el('img',full?'preview':'')
  image.width=900
  image.height=500
  if(!full) image.loading='lazy'
  frame.append(image)
  if(e.photo) void host.shelf.photo(e.photo).then(data=>{
    if(!image.isConnected) return
    if(full) image.alt=e.alias||nameOf(e.subject,host.options)
    else image.alt=''
    image.src=data
  }).catch(()=>{if(image.isConnected) host.tell('error')})
  return {frame,image}
}
