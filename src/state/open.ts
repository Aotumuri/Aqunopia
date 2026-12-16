import { fresh, type Session } from './session.ts'
import { readLink, type Link } from './share.ts'
import type { Shelf } from './store.ts'

// Follow only the bearing. Keep the active copy of a world, even
// when the shelf has several older dives generated with the same seed.
export async function resolveWorld(shelf:Shelf,link?:Link,current?:Session) {
  let world=link && link.seed===current?.seed?current:undefined
  if(!world) {
    const slots=await shelf.list()
    const slot=link?slots.find(s=>s.seed===link.seed):slots[0]
    world=slot?await shelf.load(slot.id):fresh(shelf.edition,link?.seed)
  }
  if(link?.target) world.target={...link.target}
  return world
}

export async function opening(shelf: Shelf, hash: string) {
  let warning: 'version'|'error'|'localOnly'|undefined = shelf.db ? undefined : 'localOnly'
  let link: Link|undefined
  try { link=readLink(hash) }
  catch { warning='version' }
  try {
    return {world:await resolveWorld(shelf,link),warning}
  } catch(e) {
    warning=e instanceof Error && e.message==='version' ? 'version' : 'error'
    const world=fresh(shelf.edition,link?.seed)
    if(link?.target) world.target={...link.target}
    return {world,warning}
  }
}
