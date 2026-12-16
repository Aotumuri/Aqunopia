import { resolveWorld } from '../state/open.ts'
import { invitation, type Link } from '../state/share.ts'
import { at, button, el, field } from './dom.ts'
import type { Host } from './actions.ts'
import { correspondence } from './correspondence.ts'

export function invitationPanel(host:Host) {
  const {tr,dive,shelf}=host
  const panel=el('details','invitation')
  const form=el('form','stack')
  const input=el('input')
  input.id='invitation'
  input.autocomplete='off'
  input.spellcheck=false
  const preview=el('output','long')
  preview.htmlFor.add(input.id)
  const accept=button(tr('useLink'),()=>{},'marker')
  accept.type='submit'
  accept.disabled=true
  let link:Link|undefined
  function update(next?:Link) {
    link=next
    accept.disabled=!next
    const p=next?.target
    preview.textContent=next?next.seed+(p?'  ·  '+[p.x,p.y,p.z].map(n=>+n.toFixed(2)).join(' / ')+' m':''):''
  }
  const letter=correspondence(host,next=>{
    input.value=''
    update(next)
    if(next) preview.scrollIntoView({block:'start'})
  })
  input.oninput=()=>{
    letter.clear()
    try { update(invitation(input.value)) }
    catch(e) {
      update()
      if(input.value.trim()) preview.textContent=tr(e instanceof Error && e.message==='version'?'version':'invalid')
    }
  }
  form.onsubmit=async event=>{
    event.preventDefault()
    if(!link || accept.disabled) return
    accept.disabled=input.disabled=letter.choose.disabled=true
    try {
      const world=await resolveWorld(shelf,link,dive.world)
      if(!form.isConnected || host.dive!==dive) return
      if(world===dive.world) {
        if(link.target) dive.pilot.start(null,world)
        at<HTMLDialogElement>('#panel').close()
      } else await host.switchWorld(world)
    } catch(e) { host.tell(e instanceof Error && e.message==='version'?'version':'error') }
    finally { accept.disabled=input.disabled=letter.choose.disabled=false }
  }
  const hint=el('p','hint',tr('linkHint'))
  hint.id='link-hint'
  input.setAttribute('aria-describedby',hint.id)
  form.append(field(tr('clipboard'),input),hint,letter.choose,preview,letter.result,accept)
  panel.append(el('summary','',tr('pasteLink')),form)
  return panel
}

// A same-document fragment change leaves a running dive in place.
// Show it like a paste so that following the link stays deliberate.
export function watchInvitations(host:Host,dialog:HTMLDialogElement) {
  let pending=''
  function show() {
    if(!pending || dialog.open) return
    host.action('worlds')
    if(!dialog.open) return
    const input=at<HTMLInputElement>('#invitation')
    input.closest('details')!.open=true
    input.value=pending
    pending=''
    input.dispatchEvent(new Event('input'))
    input.focus()
  }
  window.addEventListener('hashchange',()=>{
    pending=location.hash
    if(!pending) return
    try { history.replaceState(null,'',location.href.split('#')[0]) }
    catch { /* Some local file hosts retain the fragment. */ }
    show()
  })
  dialog.addEventListener('close',show)
}
