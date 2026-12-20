import { fresh, identifier, type Session } from '../state/session.ts'
import { invitationPanel } from './invitation.ts'
import { share } from '../state/share.ts'
import { backup, importFile } from '../state/backup.ts'
import { GENERATION, OFFICIAL } from '../world/ocean.ts'
import type { Vec } from '../core/math.ts'
import { at, button, download, el, field, row } from './dom.ts'
import type { Host } from './actions.ts'

export async function copyPoint(host: Host, point?: Vec) {
  const w = host.dive.world
  const remote = location.protocol!=='file:'
  const url = share(location.href,w.seed,point)
  const value = remote ? url : new URL(url).hash
  try {
    await navigator.clipboard.writeText(value)
    host.tell('copied')
  } catch {
    const input = el('input')
    input.id='url'
    input.readOnly=true
    input.value=value
    at('#receipt').textContent=''
    at('#notice').replaceChildren(field(host.tr('clipboard'),input))
    input.select()
  }
}

function create(host: Host) {
  const {tr} = host
  const form = el('form','stack')
  const seed = el('input')
  seed.type='text'
  seed.id='seed'
  seed.maxLength=96
  seed.value = OFFICIAL
  const go=button(tr('enter'),()=>{},'wave','primary')
  go.type='submit'
  form.onsubmit = async event=>{
    event.preventDefault()
    go.disabled = true
    try { await host.switchWorld(fresh(host.shelf.edition,seed.value)) }
    catch { host.tell('invalid') }
    finally { go.disabled = false }
  }
  form.append(field(tr('newSeed'),seed),row(
    button(tr('official'),()=>{seed.value=OFFICIAL}),
    button(tr('random'),()=>{seed.value=identifier().slice(0,12)}),go))
  return form
}

function actions(host: Host, w: Session) {
  const {shelf,tr} = host
  const file=el('input')
  file.type='file'
  file.accept='.json,application/json'
  file.hidden=true
  file.onchange = async()=>{
    const item=file.files?.[0]
    if(!item) return
    try {
      const {world,photos}=await importFile(item,shelf.edition,()=>window.confirm(tr('largeImport')))
      await host.switchWorld(world,photos)
    } catch(e) {
      if(e instanceof Error && e.message==='large') return
      host.tell(e instanceof Error && e.message==='version'?'version':'error')
    }
    finally { file.value='' }
  }
  const save=button(tr('export'),async()=>{
    try {
      save.disabled=true
      const file=await backup(w,id=>shelf.photo(id))
      download('Aqunopia-'+w.id.slice(0,8)+'.json',file)
    } catch { host.tell('exportFailed') }
    finally { save.disabled=false }
  },'book')
  return row(save,button(tr('import'),()=>file.click(),'plus'),file)
}

export function worlds(host: Host) {
  const {dive,tr,shelf} = host, w=dive.world
  const box=el('div','stack')
  const name=el('h2','long',w.seed)
  const saved=el('div','stack')
  box.append(name,el('p','hint',tr('generation')+'  '+GENERATION+'   ·   '+(shelf.db?tr('local'):tr('localOnly'))),
    row(button(tr('shareSeed'),()=>copyPoint(host),'share'),
        button(tr('sharePoint'),()=>copyPoint(host,dive.position),'marker')),
    invitationPanel(host),actions(host,w),el('p','hint',tr('importHelp')))
  if(location.protocol==='file:') box.append(el('p','hint',tr('copyFile')))
  box.append(el('h2','',tr('create')),create(host),el('h2','',tr('previous')),saved)
  async function refresh() {
    const slots = await shelf.list()
    saved.replaceChildren()
    if (!slots.length) saved.append(el('p','hint',tr('empty')))
    for (const slot of slots) {
      const card=el('div','slot')
      const head=el('div','long',slot.seed)
      const detail=el('small','hint',new Date(slot.date).toLocaleString(host.options.language)+'  ·  '+slot.count)
      head.append(detail)
      card.append(head)
      if(slot.id===w.id) card.append(el('span','badge',tr('now')))
      else {
        const open=button(tr('open'),async()=>{
          try { await host.switchWorld(await shelf.load(slot.id)) }
          catch { host.tell('version') }
        })
        const remove=button(tr('delete'),()=>{
          card.replaceChildren(el('span','',tr('deleteWorld')),
            button(tr('keep'),()=>void refresh()),button(tr('delete'),async()=>{
              try { await shelf.remove(await shelf.load(slot.id)); await refresh() }
              catch(e) { host.tell(e instanceof Error && e.message==='busy'?'slotBusy':'error') }
            },undefined,'danger'))
        })
        card.append(open,remove)
      }
      saved.append(card)
    }
  }
  void refresh().catch(()=>host.tell('error'))
  return box
}
