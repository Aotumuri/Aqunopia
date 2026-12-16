import { sharedObservation } from '../state/validate.ts'
import type { Link } from '../state/share.ts'
import type { Host } from './actions.ts'
import { button, el } from './dom.ts'
import { nameOf } from './names.ts'

type Message=Awaited<ReturnType<typeof sharedObservation>>

async function content(host:Host,message:Message) {
  const {entry,photo}=message
  const title=nameOf(entry.subject,host.options)
  const box=el('section','stack correspondence')
  box.append(el('h2','long',entry.alias||title))
  if(photo) {
    const image=el('img','preview')
    image.alt=entry.alias||title
    image.src=photo
    await image.decode()
    box.append(image)
  }
  if(entry.text) box.append(el('p','long',entry.text))
  box.append(el('p','hint',host.tr('receivedHint')))
  return box
}

export function correspondence(host:Host,accept:(link?:Link)=>void) {
  const {tr}=host
  const result=el('div')
  result.hidden=true
  const file=el('input')
  file.type='file'
  file.accept='.json,application/json'
  const choose=button(tr('readNote'),()=>file.click(),'book')
  let sequence=0
  function clear() {
    sequence++
    result.hidden=true
    result.replaceChildren()
  }
  file.onchange=async()=>{
    const item=file.files?.[0]
    if(!item) return
    file.value=''
    clear()
    const id=sequence
    choose.disabled=true
    accept()
    try {
      const note=await sharedObservation(item)
      if(sequence!==id || !result.isConnected) return
      const body=await content(host,note)
      if(sequence!==id || !result.isConnected) return
      result.replaceChildren(body)
      result.hidden=false
      accept({seed:note.seed,target:note.entry.p})
    } catch(e) {
      if(sequence!==id || !result.isConnected) return
      const warning=el('p','hint',tr(e instanceof Error && e.message==='version'?'version':'error'))
      warning.setAttribute('role','alert')
      result.replaceChildren(warning)
      result.hidden=false
    } finally { choose.disabled=false }
  }
  return {choose,result,clear}
}
