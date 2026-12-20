import { presets, type Tier } from '../render/quality.ts'
import { at, button, el, field, range, toggle } from './dom.ts'
import type { Host } from './actions.ts'
import { languages, type Label } from './text.ts'

export function settingsPanel(host: Host, refresh: ()=>void) {
  const {tr,options:o} = host
  const panel = el('div','set')
  const apply = () => host.configure()
  const lang = el('select')
  lang.id='language'
  for(const [code,name] of Object.entries(languages)) {
    const opt = new Option(name,code)
    opt.lang=code
    lang.add(opt)
  }
  lang.value=o.language
  lang.onchange=()=>{
    if(!Object.hasOwn(languages,lang.value)) return
    o.language=lang.value as keyof typeof languages
    apply()
    refresh()
  }
  const quality = el('select')
  quality.id='quality'
  for(const key of ['auto','low','medium','high','ultra'] as const)
    quality.add(new Option(tr(key==='auto'?'adaptive':key),key))
  quality.value=o.tier
  quality.onchange=()=>{
    o.tier=quality.value as Tier
    o.tuning={}
    apply()
    refresh()
  }
  panel.append(field(tr('language'),lang),el('h2','',tr('tabsVisual')),field(tr('quality'),quality))
  const advanced = el('details')
  const q = {...presets[o.tier==='auto'?'high':o.tier],...o.tuning}
  advanced.append(el('summary','',tr('advanced')))
  for(const [key,min,max,step] of [['ratio',.5,2,.1],['reach',65,226,1],['density',.3,1,.05],
    ['population',.32,1,.04],['dust',0,3000,20]] as const) {
    advanced.append(range(key,tr(key),q[key],min,max,step,v=>{o.tuning[key]=v;apply()},
      v=>key==='density'||key==='population' ? Math.round(v*100)+'%' : String(v)))
  }
  advanced.append(toggle('rays',tr('rays'),q.rays,v=>{o.tuning.rays=v;apply()}),
    toggle('detail',tr('detail'),q.detail,v=>{o.tuning.detail=v;apply()}),
    button(tr('reset'),()=>{o.tuning={};apply();refresh()}))
  panel.append(advanced,
    range('fov',tr('fov'),o.fov,45,97,1,v=>{o.fov=v;apply()},v=>v+'°'),
    range('sensitivity',tr('sensitivity'),o.sensitivity,.2,2.4,.1,v=>{o.sensitivity=v;apply()},v=>v.toFixed(1)+'×'),
    toggle('gentle',tr('gentle'),o.gentle,v=>{o.gentle=v;apply()}),el('h2','',tr('tabsAudio')),
    toggle('sound',tr('mute'),o.sound,()=>host.action('mute')),
    range('volume',tr('volume'),o.volume,0,1,.01,v=>{o.volume=v;apply()},v=>Math.round(v*100)+'%'))
  for(const key of ['water','voices','score','effects','cues'] as const)
    panel.append(toggle(key,tr(key),o[key],v=>{o[key]=v;apply()}))
  return panel
}

export function controls(host: Host) {
  const {tr} = host
  const content=el('div','help')
  const bindings: [string,Label][] = [
    ['W A S D','helpMove'],['Space E  /  C Q','helpUp'],['← ↑ → ↓','helpLook'],['Esc','helpLock'],
    ['− +  /  Shift','helpSpeed'],['T','tools'],['R','helpAuto'],['L','lamp'],['M','map'],['P  /  N','helpCamera'],['J','book'],
    ['F','use'],['K','pause'],['H','helpHide'],['V','mute'],['O','settings'],['B','helpWorld'],['?','keys'],
  ]
  for(const [keys,action] of bindings) {
    const r=el('div','keyline')
    r.append(el('span','',tr(action)),el('kbd','',keys))
    content.append(r)
  }
  content.append(el('p','hint',tr('hintWorld')))
  return content
}

export function automatic(host: Host) {
  const {dive,tr} = host, w=dive.world
  const content=el('div','stack')
  content.append(el('p','hint',tr('pickMode')))
  for (const mode of ['scenic','drift','life','frontier','depth','course','revisit'] as const) {
    if(mode==='course' && !w.target) continue
    if(mode==='revisit' && !w.observations.some(o=>['outline','pattern','signal'].includes(o.subject))) continue
    const label = mode==='depth' ? 'deep' : mode==='revisit' ? 'follow' : mode
    const b = button(tr(label),()=>{
      if(mode==='revisit') {
        const record = w.observations.findLast(o=>['outline','pattern','signal'].includes(o.subject))
        if(!record) return
        w.target={...record.p}
      }
      dive.pilot.start(mode,w)
      at<HTMLDialogElement>('#panel').close()
    },mode==='drift'?'wave':mode==='life'?'focus':mode==='revisit'?'marker':'bearing','choice')
    content.append(b)
  }
  if (!w.target) content.append(el('p','hint',tr('destinationHint')))
  return content
}
