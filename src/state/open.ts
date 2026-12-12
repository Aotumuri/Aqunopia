import { fresh, type Session } from './session.ts'
import { readLink } from './share.ts'
import type { Shelf } from './store.ts'

export async function opening(shelf: Shelf, hash: string) {
  let warning: 'version'|'error'|'localOnly'|undefined = shelf.db ? undefined : 'localOnly'
  let link: ReturnType<typeof readLink>
  let world: Session|undefined
  try { link=readLink(hash) }
  catch { warning='version' }
  try {
    const slots=await shelf.list()
    const slot=link ? slots.find(s=>s.seed===link?.seed) : slots[0]
    if(slot) world=await shelf.load(slot.id)
  } catch(e) { warning=e instanceof Error && e.message==='version' ? 'version' : 'error' }
  world ??= fresh(shelf.edition,link?.seed)
  if(link?.target) world.target=link.target
  return {world,warning}
}
