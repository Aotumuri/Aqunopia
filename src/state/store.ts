import { identifier, type Entry, type Session } from './session.ts'
import { reserve, Revisions } from './reserve.ts'
import { readSession, type Album, type Picture } from './validate.ts'

export interface Slot { id: string, seed: string, time: number, date: number, count: number }

function opened(edition: number) {
  return new Promise<IDBDatabase>((resolve,reject)=>{
    const req = indexedDB.open('aqunopia.'+edition,1)
    req.onupgradeneeded = () => {
      for(const table of ['worlds','slots','photos']) req.result.createObjectStore(table)
    }
    req.onerror = () => reject(req.error)
    req.onblocked = () => reject(new Error('busy'))
    req.onsuccess = () => {
      req.result.onversionchange = () => req.result.close()
      resolve(req.result)
    }
  })
}

function request<T>(req: IDBRequest<T>) {
  return new Promise<T>((resolve,reject)=>{
    req.onsuccess = () => resolve(req.result)
    req.onerror = () => reject(req.error)
  })
}

function complete(tx: IDBTransaction) {
  return new Promise<void>((resolve,reject)=>{
    tx.oncomplete = () => resolve()
    tx.onabort = () => reject(tx.error)
  })
}

function keys(w:Session) {
  const ids=new Set<string>()
  for(const e of w.observations) if(e.photo) ids.add(e.photo)
  return ids
}

// Run after the replacement slot has been queued. Only the images in
// this explicit removal are eligible. A second reference in any world
// protects the photo. Older slots have no index of their pictures.
function reclaim(tx:IDBTransaction,ids:Set<string>) {
  if(!ids.size) return
  const scan=tx.objectStore('slots').openCursor()
  scan.onsuccess=()=>{
    const cursor=scan.result
    if(!cursor) {
      for(const id of ids) tx.objectStore('photos').delete(id)
      return
    }
    const keep=(used:Iterable<string>)=>{
      for(const id of used) ids.delete(id)
      if(ids.size) cursor.continue()
    }
    if(Array.isArray(cursor.value.pictures)) keep(cursor.value.pictures)
    else {
      const load=tx.objectStore('worlds').get(cursor.primaryKey)
      load.onsuccess=()=>{
        if(!Array.isArray(load.result?.observations)) { tx.abort(); return }
        keep(keys(load.result))
      }
    }
  }
}

export class Shelf {
  edition: number
  db?: IDBDatabase
  pending = new Map<string,Picture>()
  fallback = new Map<string,Session>()

  constructor(edition: number) { this.edition = edition }
  async open() {
    try { this.db = await opened(this.edition) }
    catch { this.db = undefined }
  }

  async list(): Promise<Slot[]> {
    if (!this.db) return [...this.fallback.values()].reverse().map(w=>this.meta(w))
    const store = this.db.transaction('slots').objectStore('slots')
    const values: Slot[] = await request(store.getAll())
    return values.sort((a,b)=>b.date-a.date)
  }

  private meta(w: Session): Slot {
    return {id:w.id,seed:w.seed,time:w.time,date:Date.now(),count:w.observations.length}
  }

  async load(id: string) {
    if(!this.db) return readSession(this.fallback.get(id),this.edition)
    const tx=this.db.transaction(['worlds','slots'])
    const [raw,slot]=await Promise.all([
      request(tx.objectStore('worlds').get(id)),request(tx.objectStore('slots').get(id)),
    ])
    return this.revisions.load(readSession(raw,this.edition),slot,id)
  }

  private release?:()=>void
  private revisions=new Revisions()

  // Only the active dive holds a slot. Opening a second tab preserves
  // the exact observation and photo keys in a separate live history.
  // Publish its identity only after the reference index is on disk.
  async enter(w:Session,additions:Album={},persist=true) {
    let release=this.db?await reserve(this.edition,w.id):undefined
    const copy=release===null
    const original=w.id
    const target=copy?{...w,id:identifier()}:w
    if(copy) release=await reserve(this.edition,target.id)
    if(release===null) throw new Error('busy')
    try {
      if(copy || persist) await this.save(target,additions)
      if(!copy && original!==target.id && release) {
        release()
        release=await reserve(this.edition,target.id)
        if(release===null) throw new Error('busy')
      }
    } catch(e) {
      release?.()
      throw e
    }
    this.release?.()
    this.release=release
    if(copy) this.revisions.adopt(w,target)
    return original!==w.id
  }

  // A dialog can close and trigger an autosave while its deletion is
  // waiting for disk. Never write the old list over a successful edit.
  private edits=new Map<Session,Promise<void>>()

  async save(w:Session,additions:Album={}) {
    const edit=this.edits.get(w)
    if(edit) await edit.catch(()=>{})
    return this.persist(w,additions,new Set())
  }

  // Publish to the live session only after a successful transaction.
  async forget(w:Session,entry:Entry) {
    if(this.edits.has(w)) throw new Error('busy')
    if(!w.observations.includes(entry)) return
    const next={...w,observations:w.observations.filter(e=>e!==entry)}
    const removed=new Set(entry.photo?[entry.photo]:[])
    const edit=this.persist(next,{},removed,w).then(()=>{
      const i=w.observations.indexOf(entry)
      if(i>=0) w.observations.splice(i,1)
    })
    this.edits.set(w,edit)
    try { await edit } finally { this.edits.delete(w) }
  }

  private prune(removed:Set<string>) {
    if(!removed.size) return
    if(!this.db) for(const world of this.fallback.values())
      for(const id of keys(world)) removed.delete(id)
    for(const id of removed) this.pending.delete(id)
  }

  private async persist(w:Session,additions:Album,removed:Set<string>,owner=w) {
    if(!this.db) {
      const pictures=keys(w)
      const snapshot=structuredClone(w)
      this.fallback.delete(w.id)
      this.fallback.set(w.id,snapshot)
      for(const id of pictures) if(Object.hasOwn(additions,id)) this.pending.set(id,additions[id])
      this.prune(removed)
      return false
    }
    const tx=this.db.transaction(['worlds','slots','photos'],'readwrite')
    const written=new Map<string,Picture>()
    this.revisions.write(tx,owner,(id,revision)=>{
      const pictures=keys(w)
      tx.objectStore('worlds').put({...w,id},id)
      tx.objectStore('slots').put({...this.meta(w),id,pictures:[...pictures],revision},id)
      for(const id of pictures) {
        const data=Object.hasOwn(additions,id)?additions[id]:this.pending.get(id)
        if(data===undefined) continue
        tx.objectStore('photos').put(data,id)
        written.set(id,data)
      }
      reclaim(tx,removed)
    })
    await complete(tx)
    for(const [id,data] of written) if(data===this.pending.get(id)) this.pending.delete(id)
    this.prune(removed)
    return true
  }

  async photo(id: string) {
    const recent = this.pending.get(id)
    if (recent) return recent instanceof Blob?recent.text():recent
    if (!this.db) throw new Error('photo')
    const image = await request(this.db.transaction('photos').objectStore('photos').get(id))
    if (image instanceof Blob) return image.text()
    if (typeof image!=='string') throw new Error('photo')
    return image
  }

  async remove(w:Session) {
    const removed=keys(w)
    if(!this.db) this.fallback.delete(w.id)
    else {
      const release=await reserve(this.edition,w.id)
      if(release===null) throw new Error('busy')
      try { await this.erase(this.db,w,removed) }
      finally { release?.() }
    }
    this.prune(removed)
  }

  private async erase(db:IDBDatabase,w:Session,removed:Set<string>) {
    const {id}=w
    const tx=db.transaction(['worlds','slots','photos'],'readwrite')
    try {
      this.revisions.protect(tx,w)
      tx.objectStore('worlds').delete(id)
      tx.objectStore('slots').delete(id)
      reclaim(tx,removed)
    } catch(err) {
      tx.abort()
      throw err
    }
    await complete(tx)
  }
}
