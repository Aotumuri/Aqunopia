import type { Session } from './session.ts'
import { readSession, type Archive } from './validate.ts'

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

export class Shelf {
  edition: number
  db?: IDBDatabase
  pending = new Map<string,string>()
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
    const raw = this.db ? await request(this.db.transaction('worlds').objectStore('worlds').get(id))
      : this.fallback.get(id)
    return readSession(raw,this.edition)
  }

  // enqueue everything before the first await. IDB clones the world at put()
  // and commits the slot, records and new images in one transaction.
  async save(w: Session, additions: Record<string,string> = {}) {
    for (const [id,data] of Object.entries(additions)) this.pending.set(id,data)
    if (!this.db) {
      this.fallback.set(w.id,structuredClone(w))
      return false
    }
    const tx = this.db.transaction(['worlds','slots','photos'],'readwrite')
    const written: string[] = []
    try {
      tx.objectStore('worlds').put(w,w.id)
      tx.objectStore('slots').put(this.meta(w),w.id)
      for (const n of w.observations) {
        if (!n.photo || !this.pending.has(n.photo)) continue
        tx.objectStore('photos').put(this.pending.get(n.photo),n.photo)
        written.push(n.photo)
      }
    } catch(err) {
      tx.abort()
      throw err
    }
    await complete(tx)
    for (const id of written) this.pending.delete(id)
    return true
  }

  async photo(id: string) {
    const recent = this.pending.get(id)
    if (recent) return recent
    if (!this.db) throw new Error('photo')
    const image = await request(this.db.transaction('photos').objectStore('photos').get(id))
    if (typeof image!=='string') throw new Error('photo')
    return image
  }

  async archive(w: Session): Promise<Archive> {
    const world = structuredClone(w)
    const photos: Record<string,string> = {}
    await Promise.all(world.observations.map(async n=>{
      if(n.photo) photos[n.photo] = await this.photo(n.photo)
    }))
    return { world, photos }
  }

  async remove(w: Session) {
    if (!this.db) {
      this.fallback.delete(w.id)
      for(const e of w.observations) if(e.photo) this.pending.delete(e.photo)
      return
    }
    const tx = this.db.transaction(['worlds','slots','photos'],'readwrite')
    tx.objectStore('worlds').delete(w.id)
    tx.objectStore('slots').delete(w.id)
    for (const n of w.observations) if (n.photo) tx.objectStore('photos').delete(n.photo)
    await complete(tx)
  }
}
