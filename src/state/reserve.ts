import { identifier, type Session } from './session.ts'

// Coordinate tabs sharing a browser profile. Request without waiting so
// a second view can continue immediately in its own slot. The browser
// releases the lock if the document goes away during a dive.
type Release=()=>void

export async function reserve(edition:number,id:string,locks=globalThis.navigator?.locks) {
  if(!locks) return
  return new Promise<Release|null>((resolve,reject)=>{
    const name='aqunopia.'+edition+'.'+id
    locks.request(name,{ifAvailable:true},lock=>{
      if(!lock) { resolve(null); return }
      return new Promise<void>(release=>resolve(release))
    }).catch(reject)
  }).catch(()=>undefined)
}

// Hold the revision alongside the live object. Keep it out of portable
// saves. An old slot without a revision still differs from a missing one.
export class Revisions {
  private current=new WeakMap<Session,string>()

  load(world:Session,slot:{id:string,revision?:string},id:string) {
    if(world.id!==id || slot?.id!==id) throw new Error('invalid')
    this.current.set(world,slot.revision??'')
    return world
  }

  adopt(world:Session,copy:Session) {
    world.id=copy.id
    this.current.set(world,this.current.get(copy)!)
  }

  private matches(owner:Session,slot?:{revision?:string}) {
    return this.current.get(owner)===(slot?(slot.revision??''):undefined)
  }

  // The slot selected for removal must still be the one loaded for
  // confirmation. Abort any queued reclamation with the deletion.
  protect(tx:IDBTransaction,owner:Session) {
    const check=tx.objectStore('slots').get(owner.id)
    check.onsuccess=()=>{if(!this.matches(owner,check.result)) tx.abort()}
  }

  // Check and replace in the same readwrite transaction. This also
  // protects tabs without Web Locks and a load overtaken by a save.
  write(tx:IDBTransaction,owner:Session,put:(id:string,revision:string)=>void) {
    const slots=tx.objectStore('slots')
    const revision=identifier()
    let next=owner.id
    const compare=()=>{
      const id=owner.id
      const read=slots.get(id)
      read.onsuccess=()=>{
        try {
          // A queued save may follow an earlier fork of this object.
          if(id!==owner.id) return compare()
          next=this.matches(owner,read.result)?id:identifier()
          put(next,revision)
        } catch { tx.abort() }
      }
    }
    compare()
    tx.addEventListener('complete',()=>{
      owner.id=next
      this.current.set(owner,revision)
    })
  }
}
