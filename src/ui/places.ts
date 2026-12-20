import type { Entry } from '../state/session.ts'
import type { Host } from './actions.ts'
import { button, el, field, row } from './dom.ts'
import { coordinates } from './sighting.ts'
import { nameOf } from './names.ts'

// A collapsed list must not create a hidden button for every observation.
// Keep the original entries and materialize just the visible page.
export function places(host:Host,pick:(entry:Entry)=>void) {
  const {dive,options,tr}=host,items=dive.world.observations
  const list=el('details','stations')
  const search=el('input')
  search.id='findPlace'
  search.type='search'
  const page=el('div','marked')
  const nav=row()
  const total=el('span','hint')
  const back=button(tr('previousPage'),()=>move(-1))
  const more=button(tr('nextPage'),()=>move(1))
  const size=24
  const title=(n:Entry)=>n.alias||nameOf(n.subject,options)
  let start=0,found:Entry[]=items
  list.append(el('summary','',tr('observed')+'  ·  '+items.length))
  nav.append(back,total,more)

  function show() {
    page.replaceChildren()
    nav.hidden=found.length<=size
    total.textContent=(1+Math.floor(start/size))+' / '+Math.ceil(found.length/size)
    back.disabled=!start
    more.disabled=start+size>=found.length
    const last=found.length-start
    for(let i=last-1;i>=Math.max(0,last-size);i--) {
      const n=found[i]
      const item=button(title(n),()=>pick(n),'marker','plain')
      item.append(el('small','hint',coordinates(n.p)))
      page.append(item)
    }
    if(!found.length) page.append(el('p','hint',tr('noMatch')))
  }

  function move(step:number) {
    start+=step*size
    show()
    page.querySelector('button')?.focus()
  }

  search.oninput=()=>{
    const query=search.value.trim().toLowerCase()
    found=query?items.filter(n=>[n.alias,nameOf(n.subject,options),n.text]
      .some(s=>s.toLowerCase().includes(query))):items
    start=0
    show()
  }
  list.addEventListener('toggle',()=>{
    list.append(field(tr('search'),search),page,nav)
    show()
  },{once:true})
  return list
}
