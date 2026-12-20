import type { Tier } from '../render/quality.ts'
import { button, el, field, range, toggle } from './dom.ts'
import type { Host } from './actions.ts'
import { languages, type Label } from './text.ts'

function adjustments(host:Host) {
  const {tr,options:o}=host
  const details=el('details'),summary=el('summary','',tr('advanced'))
  const reset=button(tr('reset'),()=>{
    o.tuning={}
    host.configure('tuning')
    sync()
    reset.focus({preventScroll:true})
  })
  const sync=()=>{
    details.replaceChildren(summary)
    const q=host.quality()
    for(const [key,min,max,step] of [['ratio',.5,2,.01],['reach',65,226,1],['density',.3,1,.01],
      ['population',.32,1,.01],['dust',0,3000,1]] as const) {
      const format=(v:number)=>key==='density'||key==='population'?Math.round(v*100)+'%':
        key==='ratio'?v.toFixed(2)+'×':key==='reach'?v+' m':String(v)
      const field=range(key,tr(key),q[key],min,max,step,v=>{
        o.tuning[key]=v
        field.querySelector('.hint')?.remove()
        host.configure('tuning')
      },format)
      // A slow device can adapt below the manual scale. Keep that live
      // reading distinct from the first selectable manual increment.
      if(key==='ratio' && q.ratio<min)
        field.querySelector('span')!.append(el('small','hint',' · '+tr('adaptive')+' '+format(q.ratio)))
      details.append(field)
    }
    for(const key of ['rays','detail'] as const)
      details.append(toggle(key,tr(key),q[key],v=>{o.tuning[key]=v;host.configure('tuning')}))
    details.append(reset)
  }
  sync()
  return {details,sync}
}

export function settingsPanel(host: Host, refresh: ()=>void) {
  const {tr,options:o} = host
  const panel = el('div','set')
  const advanced=adjustments(host)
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
    host.configure('language')
    refresh()
    const select=document.getElementById('language')!
    select.closest('.set')!.querySelector('details')!.open=advanced.details.open
    select.focus({preventScroll:true})
  }
  const quality = el('select')
  quality.id='quality'
  for(const key of ['auto','low','medium','high','ultra'] as const)
    quality.add(new Option(tr(key==='auto'?'adaptive':key),key))
  quality.value=o.tier
  quality.onchange=()=>{
    o.tier=quality.value as Tier
    o.tuning={}
    host.configure('tier')
    advanced.sync()
  }
  panel.append(field(tr('language'),lang),el('h2','',tr('tabsVisual')),field(tr('quality'),quality))
  panel.append(advanced.details,
    range('fov',tr('fov'),o.fov,45,97,1,v=>{o.fov=v;host.configure('fov')},v=>v+'°'),
    range('sensitivity',tr('sensitivity'),o.sensitivity,.2,2.4,.1,v=>{o.sensitivity=v;host.configure('sensitivity')},v=>v.toFixed(1)+'×'),
    toggle('gentle',tr('gentle'),o.gentle,v=>{o.gentle=v;host.configure('gentle')}),el('h2','',tr('tabsAudio')),
    toggle('sound',tr('mute'),o.sound,()=>host.action('mute')),
    range('volume',tr('volume'),o.volume,0,1,.01,v=>{o.volume=v;host.configure('volume')},v=>Math.round(v*100)+'%'))
  for(const key of ['water','voices','score','effects','cues'] as const)
    panel.append(toggle(key,tr(key),o[key],v=>{o[key]=v;host.configure(key)}))
  return panel
}

export function controls(host: Host) {
  const {tr} = host
  const content=el('div','help')
  content.append(el('p','hint',tr('touchGuide')))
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
