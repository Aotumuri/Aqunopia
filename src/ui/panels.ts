import type { Entry } from '../state/session.ts'
import type { Host } from './actions.ts'
import { chart } from './chart.ts'
import { at } from './dom.ts'
import { icon, type Icon } from './icons.ts'
import { projectSheet } from './sheet.ts'
import { journal } from './journal.ts'
import { controls, settingsPanel } from './options.ts'
import { automatic } from './voyage.ts'
import { worlds } from './worlds.ts'

interface Projected {
  element:HTMLElement
  develop:(t:number)=>void
}

export type Panel = 'auto'|'worlds'|'keys'|'settings'|'map'|'book'
const mark:Record<Panel,Icon>={auto:'auto',worlds:'brand',keys:'keys',settings:'settings',map:'map',book:'book'}

export function present(host: Host, kind: Panel, note?: Entry) {
  const dialog = at<HTMLDialogElement>('#panel')
  if(document.pointerLockElement) document.exitPointerLock()
  at('#panelSymbol').replaceChildren(icon(mark[kind]))
  at('#title').textContent=host.tr(kind)
  at('#dismiss').replaceChildren(icon('close'))
  at('#dismiss').setAttribute('aria-label',host.tr('close'))
  at('#receipt').textContent=at('#notice').textContent=''
  const builders: Record<Panel,()=>HTMLElement|Projected> = {
    auto:()=>automatic(host),
    worlds:()=>worlds(host),
    keys:()=>controls(host),
    settings:()=>settingsPanel(host,()=>present(host,'settings')),
    map:()=>chart(host),
    book:()=>journal(host,note),
  }
  dialog.dataset.panel=kind
  const page=builders[kind]()
  const {element,develop}=page instanceof HTMLElement?{element:page,develop:undefined}:page
  at('#content').replaceChildren(element)
  if(!dialog.open) {
    dialog.showModal()
    projectSheet(host,develop)
  } else {
    develop?.(1)
    at('#dismiss').focus()
  }
  at('#content').scrollTop=0
}
