import { smooth } from '../core/math.ts'
import { current } from '../world/ocean.ts'
import type { Mode } from '../explore/pilot.ts'
import type { Host } from './actions.ts'
import { at, button, el } from './dom.ts'
import type { Icon } from './icons.ts'
import { compass, flowReading } from './compass.ts'

const signs:Record<Mode,Icon>={
  scenic:'sun',drift:'wave',life:'fish',frontier:'beyond',depth:'descend',course:'route',revisit:'marker',
}

// Drift is the background current used by the pilot. It is neither
// the selected swim speed nor the sum of all local disturbances.
function instrument({dive,tr}:Host) {
  const {pose:{p,yaw},time}=dive.world
  const flow=flowReading(current(dive.seed,p.x,p.z,p.y,time),yaw)
  const unit=el('div','drift')
  const compassFace=el('div','rose')
  compassFace.setAttribute('aria-hidden','true')
  const dial=el('canvas')
  const marks=el('div','cardinals')
  for(const letter of ['N','E','S','W']) marks.append(el('span',letter,letter))
  compassFace.append(dial,marks)
  const key=el('dl')
  const bearing=el('dd','direction',flow.current)
  const speed=el('span','rate',flow.speed+' m/s')
  bearing.append(speed)
  key.append(el('dt','',tr('ambientFlow')),bearing,el('dt','',tr('azimuth')),el('dd','view',flow.view))
  unit.append(compassFace,key)
  const trace=compass(dial,flow)
  const develop=(t:number)=>{
    marks.style.opacity=t===1?'':String(smooth(.37,.65,t))
    trace(t)
  }
  return {unit,develop}
}

export function automatic(host:Host) {
  const {dive,tr}=host,w=dive.world
  const element=el('div','voyage')
  const routes=el('div','routes')
  const {unit,develop:face}=instrument(host)
  const record=w.observations.findLast(o=>['outline','pattern','signal'].includes(o.subject))
  element.append(el('p','hint',tr('pickMode')),unit,routes)
  for(const mode of ['scenic','drift','life','frontier','depth','course','revisit'] as const) {
    if(mode==='course' && !w.target || mode==='revisit' && !record) continue
    const label=mode==='depth'?'deep':mode==='revisit'?'follow':mode
    const item=button(tr(label),()=>{
      if(mode==='revisit' && record) w.target={...record.p}
      dive.pilot.start(mode,w)
      at<HTMLDialogElement>('#panel').close()
    },signs[mode],'choice')
    routes.append(item)
  }
  if(!w.target) element.append(el('p','hint',tr('destinationHint')))
  const contacts=Array.from(routes.querySelectorAll('button'))
  const nodes=contacts.map((item,index)=>{
    const arc=Math.abs(2*index/(contacts.length-1)-1)
    item.style.setProperty('--arc',String(1-arc*arc))
    return {arc,line:item.querySelector('path')!,label:item.querySelector('span')!}
  })
  for(const {line} of nodes) line.setAttribute('pathLength','1')
  const develop=(t:number)=>{
    face(t)
    for(const {arc,line,label} of nodes) {
      const start=.36+.149*arc
      const ink=smooth(start,start+.248,t)
      const wipe=smooth(start+.084,start+.335,t)
      line.style.strokeDasharray=ink===1?'':ink+' 1'
      line.style.opacity=ink===1?'':String(Math.min(1,ink*5))
      label.style.clipPath=wipe===1?'':'inset(0 '+(100-wipe*100)+'% 0 0)'
    }
  }
  return {element,develop}
}
