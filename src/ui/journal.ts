import { identifier, type Entry } from '../state/session.ts'
import { at, button, download, el, field, row } from './dom.ts'
import type { Host } from './actions.ts'
import { nameOf } from './names.ts'
import { copyPoint } from './worlds.ts'

export const coordinate=(v:number)=>v.toFixed(1).replace(/^-0\.0$/,'0.0')

export function coordinates(n: {x:number,y:number,z:number}) {
  return [n.x,n.y,n.z].map(coordinate).join('  /  ')
}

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

async function showPhoto(host: Host,e: Entry,image: HTMLImageElement) {
  if(!e.photo) return
  try {
    image.src=await host.shelf.photo(e.photo)
    image.alt=e.alias||nameOf(e.subject,host.options)
  } catch { host.tell('error') }
}

export function journal(host: Host, current?: Entry) {
  const {dive,tr,options} = host, w=dive.world
  const root=el('div','stack')
  const search=el('input')
  search.type='search'
  search.id='search'
  let filter:'notes'|'stars'|'photos'|'catalogue'='notes'
  function title(e:Entry) { return e.alias||nameOf(e.subject,options) }

  function detail(e: Entry) {
    const back=button(tr('back'),list,'back','plain')
    root.replaceChildren(back)
    if(e.photo) {
      const photo=el('img','preview')
      photo.width=900
      photo.height=500
      root.append(photo)
      void showPhoto(host,e,photo)
      const link=el('a','save-photo',tr('download'))
      link.download='Aqunopia-'+e.id.slice(0,8)+'.jpg'
      link.onclick=()=>{link.href=photo.src}
      photo.onload=()=>{link.href=photo.src}
      root.append(link)
    }
    const head=el('h2','long',nameOf(e.subject,options))
    const info=el('div','hint',coordinates(e.p)+'  ·  '+Math.floor(e.time/60)+' min')
    const name=el('input')
    name.id='alias'
    name.value=e.alias
    name.maxLength=96
    const memo=el('textarea')
    memo.id='memo'
    memo.value=e.text
    memo.rows=5
    memo.maxLength=8000
    const favorite=button(tr('star'),()=>{
      e.star=!e.star
      favorite.setAttribute('aria-pressed',String(e.star))
      void host.save()
    },'star')
    favorite.setAttribute('aria-pressed',String(e.star))
    const controls=row(favorite,button(tr('sharePoint'),()=>copyPoint(host,e.p),'share'),
      button(tr('steer'),()=>{
        w.target={...e.p}
        dive.pilot.start('course',w)
        at<HTMLDialogElement>('#panel').close()
      },'marker'))
    const update=()=>{e.alias=name.value;e.text=memo.value}
    name.oninput=memo.oninput=update
    const exportNote=button(tr('data'),async()=>{
      const note={seed:w.seed,version:w.version,entry:e,photo:e.photo?await host.shelf.photo(e.photo):undefined}
      download('Aqunopia-observation.json',new Blob([JSON.stringify(note)],{type:'application/json'}))
    })
    const remove=button(tr('delete'),()=>{
      const confirm=row(el('span','',tr('confirm')),button(tr('keep'),()=>detail(e)),
        button(tr('delete'),async()=>{
          w.observations=w.observations.filter(n=>n.id!==e.id)
          await host.save()
          list()
        },undefined,'danger'))
      remove.replaceWith(confirm)
    })
    root.append(head,info,controls,field(tr('name'),name),field(tr('memo'),memo),
      row(button(tr('save'),async()=>{update();if(await host.save()) host.tell('saved')},'pencil','primary'),
        exportNote,remove))
    at('#panel').scrollTop=0
    // Focus the first action above the image. Moving directly to the
    // alias field scrolls the photograph away and raises a touch keyboard.
    if(root.isConnected) (e.photo?back:name).focus()
  }

  function list() {
    const gallery=el('div','gallery')
    function results(){
      const used=new Set<string>()
      const query=search.value.trim().toLowerCase()
      const found=w.observations.toReversed().filter(e=>{
        if(filter==='stars' && !e.star || filter==='photos' && !e.photo) return false
        if(![e.alias,e.text,nameOf(e.subject,options)].join(' ').toLowerCase().includes(query)) return false
        if(filter==='catalogue'&&used.has(e.subject)) return false
        used.add(e.subject)
        return true
      })
      gallery.replaceChildren()
      if(!found.length) gallery.append(el('p','hint',tr(w.observations.length?'noMatch':'empty')))
      for(const e of found){
        const card=button((e.star?'★ ':'')+(filter==='catalogue'?nameOf(e.subject,options):title(e)),
          ()=>detail(e),e.photo?undefined:'marker','entry')
        card.append(el('small','hint',coordinates(e.p)))
        if (e.photo) {
          const img=el('img')
          img.loading='lazy'
          img.width=180
          img.height=90
          card.prepend(img)
          void showPhoto(host,e,img)
        }
        gallery.append(card)
      }
    }
    const bar=row()
    for(const key of ['notes','photos','stars','catalogue'] as const){
      const b=button(tr(key),()=>{
        filter=key
        for(const item of bar.querySelectorAll('button')) item.setAttribute('aria-pressed',String(item===b))
        results()
      })
      b.setAttribute('aria-pressed',String(key===filter))
      bar.append(b)
    }
    search.oninput=results
    root.replaceChildren(row(button(tr('record'),()=>detail(observe(host)),'pencil','primary')),
      bar,field(tr('search'),search),gallery)
    results()
    if(root.isConnected) search.focus()
  }
  if(current) detail(current)
  else list()
  return root
}
