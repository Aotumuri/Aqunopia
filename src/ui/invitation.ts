import { resolveWorld } from '../state/open.ts'
import { invitation, type Link } from '../state/share.ts'
import { at, button, el, field } from './dom.ts'
import type { Host } from './actions.ts'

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
  input.oninput=()=>{
    link=undefined
    try {
      link=invitation(input.value)
      const {seed,target:p}=link
      preview.textContent=seed+(p?'  ·  '+[p.x,p.y,p.z].join(' / ')+' m':'')
    } catch(e) {
      preview.textContent=input.value.trim()?tr(e instanceof Error && e.message==='version'?'version':'invalid'):''
    }
    accept.disabled=!link
  }
  form.onsubmit=async event=>{
    event.preventDefault()
    if(!link || accept.disabled) return
    accept.disabled=input.disabled=true
    try {
      const world=await resolveWorld(shelf,link,dive.world)
      if(!form.isConnected || host.dive!==dive) return
      if(world===dive.world) {
        if(link.target) dive.pilot.start(null,world)
        at<HTMLDialogElement>('#panel').close()
      } else await host.switchWorld(world)
    } catch(e) { host.tell(e instanceof Error && e.message==='version'?'version':'error') }
    finally { accept.disabled=input.disabled=false }
  }
  const hint=el('p','hint',tr('linkHint'))
  hint.id='link-hint'
  input.setAttribute('aria-describedby',hint.id)
  form.append(field(tr('clipboard'),input),hint,preview,accept)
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
