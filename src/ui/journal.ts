import { identifier, type Entry } from '../state/session.ts'
import { at, button, el, field, row } from './dom.ts'
import { icon } from './icons.ts'
import type { Host } from './actions.ts'
import { nameOf } from './names.ts'
import { imprint, negatives, type Print } from './sighting.ts'
import { prints } from './contact-print.ts'
import { editor } from './entry.ts'

export function observe(host: Host, picture?: string) {
  const d=host.dive
  const subject=d.focus()
  const entry: Entry = {id:identifier(),subject:subject.subject,p:picture?{...d.position}:subject.p,
    time:d.world.time,alias:'',text:'',star:false}
  if (picture) {
    entry.photo=identifier()
    host.shelf.pending.set(entry.photo,picture)
  }
  d.world.observations.push(entry)
  void host.save().then(ok=>{if(ok) host.tell(picture?'captured':'recorded')})
  return entry
}

const filters=['notes','photos','stars','catalogue'] as const
const symbols=['book','photo','star','fish'] as const
type Section=typeof filters[number]
const size=24

export function collected(entries:Entry[],mode:Section,query:string,subject:(n:Entry)=>string) {
  const used=new Set<string>()
  const term=query.trim().toLowerCase()
  if(mode==='notes' && !term) return entries
  const found:Entry[]=[]
  for(let i=entries.length-1;i>=0;i--) {
    const e=entries[i]
    if(mode==='stars' && !e.star || mode==='photos' && !e.photo) continue
    if(term && ![e.alias,e.text,subject(e)].join(' ').toLowerCase().includes(term)) continue
    if(mode==='catalogue'){
      if(used.has(e.subject)) continue
      used.add(e.subject)
    }
    found.push(e)
  }
  return found.reverse()
}

function cardFor(host:Host,e:Entry,guide:boolean,print:Print,select:()=>void) {
  const subject=nameOf(e.subject,host.options)
  const title=guide?subject:e.alias||subject
  const card=button((e.star?'★ ':'')+title,select,undefined,'entry')
  const name=card.querySelector('span')!
  name.className='subject'
  const label=el('span','caption')
  label.append(name,imprint(host,e))
  card.replaceChildren(label)
  if(e.photo) card.prepend(print(e).frame)
  return card
}

export function journal(host: Host, current?: Entry) {
  const {dive,tr,options}=host
  const items=dive.world.observations
  const root=el('div',items.length?'journal logged':'journal')
  const light=prints(root,host)
  const photos=negatives(host,root)
  const search=el('input')
  search.type='search'
  search.placeholder=' '
  search.id='search'
  const lens=field(tr('search'),search)
  lens.prepend(icon('search'))
  lens.classList.add('find')
  const bar=el('div','sections')
  const record=button(tr('record'),()=>detail(observe(host)),'pencil','etch')
  const strip=row(lens,record)
  strip.classList.add('collections')
  const gallery=el('div','gallery')
  const pager=row()
  pager.classList.add('rulings')
  const subject=(n:Entry)=>nameOf(n.subject,options)
  let filter:Section='notes',page=0

  function detail(e:Entry) {
    editor(host,root,e,photos.print,()=>list(e))
    photos.release()
    gallery.replaceChildren()
    light.change('detail')
  }

  function results(last?:Entry) {
    const found=collected(items,filter,search.value,subject)
    const count=Math.ceil(found.length/size)
    page=Math.max(0,Math.min(count-1,page))
    pager.hidden=count<2
    if(count>=2) {
      const move=(step:number)=>{
        page+=step
        results()
        gallery.querySelector('button')?.focus()
        light.change('section')
      }
      const prev=button(tr('previousPage'),()=>move(-1),'back')
      const next=button(tr('nextPage'),()=>move(1),'arrow')
      prev.disabled=!page
      next.disabled=page+1===count
      pager.replaceChildren(prev,el('span','hint',(page+1)+' / '+count),next)
    }
    gallery.replaceChildren()
    if(!found.length) {
      const hint=el('p','hint',tr(items.length?'noMatch':'empty'))
      hint.prepend(icon(items.length?'search':'book'))
      gallery.append(hint)
    }
    const end=found.length-page*size
    let previous:HTMLButtonElement|undefined
    for(let i=end-1;i>=Math.max(0,end-size);i--){
      const e=found[i]
      const entry=cardFor(host,e,filter==='catalogue',photos.print,()=>detail(e))
      if(e===last) previous=entry
      gallery.append(entry)
    }
    photos.release()
    if(last && root.isConnected){
      const focus=previous??gallery.querySelector('button')??record
      focus.focus({preventScroll:true})
      focus.scrollIntoView({block:'nearest'})
    }
  }
  for(const [index,key] of filters.entries()){
    const b=button(tr(key),()=>{
      if(key===filter) return
      page=0
      filter=key
      for(const item of bar.querySelectorAll('button')) item.setAttribute('aria-pressed',String(item===b))
      results()
      light.change('section')
    },symbols[index])
    b.setAttribute('aria-pressed',String(key===filter))
    bar.append(b)
  }
  search.oninput=()=>{page=0;results()}
  function list(last?:Entry) {
    root.replaceChildren(bar,strip,gallery,pager)
    if(root.isConnected) at('#content').scrollTop=0
    results(last)
    if(last) light.change('index')
  }
  if(current) detail(current)
  else list()
  return {element:root,develop:light.opening()}
}
