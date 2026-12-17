import { MeshoptDecoder } from 'meshopt'

// Small binary views into one optional transfer. The index is part of
// the compiled program. Never infer counts or offsets from network data.
function split(layout,buffer) {
  let offset=0
  const shapes={}
  for(const [id,parts] of Object.entries(layout)) {
    shapes[id]=parts.map(([n,m,...lengths])=>[n,m,...lengths.map(bytes=>{
      const view=new Uint8Array(buffer,offset,bytes)
      offset+=bytes
      return view
    })])
  }
  if(offset!==buffer.byteLength) throw new Error('Unexpected mesh packet size')
  return shapes
}

export class MeshPack {
  bytes=0
  retry=0

  constructor(source,read,library) {
    this.source=source
    this.read=read
    this.library=library
  }

  request() {
    if(this.shapes || !this.source || performance.now()<this.retry) return
    return this.pending??=this.load()
  }

  async load() {
    const lib=this.library
    lib.requests++
    lib.pending++
    const controller=new AbortController()
    // Do not leave a disconnected tab waiting on one optional packet.
    const timeout=setTimeout(()=>controller.abort(),12000)
    try {
      const [buffer]=await Promise.all([this.read(this.source.url,controller.signal),MeshoptDecoder.ready])
      if(!MeshoptDecoder.supported) throw new Error('Unsupported decoder')
      if(globalThis.crypto?.subtle) {
        const sum=await crypto.subtle.digest('SHA-256',buffer)
        const tag=Array.from(new Uint8Array(sum,0,8),x=>x.toString(16).padStart(2,'0')).join('')
        if(!this.source.url.endsWith('?'+tag)) throw new Error('Unexpected mesh packet digest')
      }
      this.shapes=split(this.source.layout,buffer)
      this.bytes=buffer.byteLength
    } catch {
      this.reject()
    } finally {
      clearTimeout(timeout)
      this.pending=undefined
      lib.pending--
    }
  }

  reject() {
    this.shapes=undefined
    this.bytes=0
    this.library.failures++
    this.retry=performance.now()+4000
  }

  // A start inside a forest may use the packet on its very first draw.
  // A late response may still be useful while the regular GLBs arrive.
  async prepare() {
    const data=this.request()
    if(!data) return
    let timer
    try {
      await Promise.race([data,new Promise(resolve=>{timer=setTimeout(resolve,800)})])
    } finally { clearTimeout(timer) }
  }
}
