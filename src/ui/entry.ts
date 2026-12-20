import type { Entry } from '../state/session.ts'
import type { Host } from './actions.ts'
import { at, button, download, el, field, row } from './dom.ts'
import { nameOf } from './names.ts'
import { imprint, type Print } from './sighting.ts'
import { copyPoint } from './worlds.ts'

function original(host:Host,e:Entry,root:HTMLElement,bar:HTMLElement,print:Print) {
  const {frame,image}=print(e,true)
  root.append(frame)
  const link=el('a','save-photo',host.tr('download'))
  link.hidden=true
  const attach=()=>{
    const type=image.src.slice('data:image/'.length,image.src.indexOf(';'))
    link.download='Aqunopia-'+e.id.slice(0,8)+'.'+(type==='jpeg'?'jpg':type)
    link.href=image.src
    link.hidden=false
  }
  if(image.complete && image.naturalWidth) attach()
  else image.onload=attach
  bar.append(link)
}

function actions(host:Host,e:Entry) {
  const {dive,tr}=host
  const favorite=button(tr('star'),()=>{
    e.star=!e.star
    favorite.setAttribute('aria-pressed',String(e.star))
    void host.save()
  },'star')
  favorite.setAttribute('aria-pressed',String(e.star))
  const controls=row(favorite,button(tr('sharePoint'),()=>copyPoint(host,e.p),'share'),
    button(tr('steer'),()=>{
      dive.world.target={...e.p}
      dive.pilot.start('course',dive.world)
      at<HTMLDialogElement>('#panel').close()
    },'marker'))
  controls.classList.add('rulings')
  return controls
}

async function exportNote(host:Host,e:Entry) {
  const {seed,version}=host.dive.world
  try {
    const entry={...e}
    const note={seed,version,entry,photo:entry.photo?await host.shelf.photo(entry.photo):undefined}
    download('Aqunopia-observation.json',new Blob([JSON.stringify(note)],{type:'application/json'}))
  } catch { host.tell('error') }
}

export function editor(host:Host,root:HTMLElement,e:Entry,print:Print,leave:()=>void) {
  const {dive,tr,options}=host
  const back=button(tr('back'),leave,'back','plain')
  const bar=row(back)
  bar.classList.add('negativeTop')
  root.replaceChildren(bar)
  if(e.photo) original(host,e,root,bar,print)
  const head=row(el('h2','long',nameOf(e.subject,options)),imprint(host,e))
  head.classList.add('caption')
  const name=el('input')
  name.id='alias'
  name.value=e.alias
  name.maxLength=96
  const memo=el('textarea')
  memo.id='memo'
  memo.value=e.text
  memo.rows=5
  memo.maxLength=8000
  const update=()=>{e.alias=name.value;e.text=memo.value}
  name.oninput=memo.oninput=update

  const remove=button(tr('delete'),()=>{
    const keep=button(tr('keep'),()=>{confirm.replaceWith(remove);remove.focus()})
    const confirm=row(el('span','',tr('confirm')),keep,
      button(tr('delete'),async()=>{
        if(root.inert) return
        update()
        root.inert=true
        try { await host.shelf.forget(dive.world,e) }
        catch { host.tell('saveFailed'); return }
        finally { root.inert=false }
        if(root.isConnected && root.contains(confirm) && at<HTMLDialogElement>('#panel').open) leave()
      },undefined,'danger'))
    remove.replaceWith(confirm)
    keep.focus()
  },undefined,'remove')
  const save=button(tr('save'),async()=>{
    update()
    if(await host.save()) host.tell('saved')
  },'pencil','etch')
  const footer=row(save,button(tr('data'),()=>exportNote(host,e),'share'),remove)
  footer.classList.add('rulings')
  root.append(head,actions(host,e),field(tr('name'),name),field(tr('memo'),memo),footer)
  if(root.isConnected) {
    at('#content').scrollTop=0
    back.focus({preventScroll:true})
  }
}
