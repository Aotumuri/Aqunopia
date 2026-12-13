import * as T from 'three'

async function bitmap(bytes) {
  return createImageBitmap(new Blob([bytes],{type:'image/jpeg'}),{colorSpaceConversion:'none'})
}

// Shared detail for nearby rigid surfaces. No partially decoded set is
// visible, including after a failed load or a reset between two downloads.
export class Surfaces {
  bytes=0
  transferred=0
  retry=0
  active=null
  used=-Infinity

  constructor(u,urls,read,owner,decode=bitmap,name='uWear',channels=['Color','Normal','Rough']) {
    this.u=u
    this.urls=urls
    this.read=read
    this.owner=owner
    this.decode=decode
    this.slots=channels.map(suffix=>name+suffix)
    for(const key of this.slots) u[key]={value:null}
    this.strength=u[name]={value:0}
  }

  use(frame) {
    if(!this.urls) return
    this.used=frame
    if(this.active || frame<this.retry) return
    this.active=new AbortController()
    return this.load(this.active.signal)
  }

  async load(signal) {
    const owner=this.owner
    owner.pending++
    const maps=await Promise.allSettled(this.urls.map(async url=>{
      const data=await this.read(url,signal)
      signal.throwIfAborted()
      this.transferred+=data.byteLength
      return this.decode(data)
    }))
    owner.pending--
    if(signal.aborted || maps.some(x=>x.status==='rejected')) {
      for(const m of maps) m.value?.close()
      if(!signal.aborted) {
        owner.failures++
        this.retry=owner.frame+240
        this.active=null
      }
      return
    }
    maps.forEach(({value:image},i)=>{
      const texture=new T.Texture(image)
      const slot=this.slots[i]
      // Height relief on the natural coast uses B too. Only separate
      // tangent and roughness inputs can discard the unused channels.
      if(slot.endsWith('Color')) texture.colorSpace=T.SRGBColorSpace
      if(slot.endsWith('Normal')) texture.format=T.RGFormat
      if(slot.endsWith('Rough')) texture.format=T.RedFormat
      texture.wrapS=texture.wrapT=T.RepeatWrapping
      texture.flipY=false
      texture.needsUpdate=true
      this.u[this.slots[i]].value=texture
      const channels=texture.format===T.RedFormat?1:texture.format===T.RGFormat?2:4
      this.bytes+=Math.ceil(image.width*image.height*channels*4/3)
    })
    owner.textureBytes+=this.bytes
    this.strength.value=1
  }

  // In an advancing scene, reveal the newly available finish over a
  // short interval. The first complete view of a still scene is final.
  present(time) {
    const last=this.lastTime
    this.lastTime=time
    if(!this.bytes || this.arrived===null) return
    if(this.arrived===undefined) {
      this.arrived=time>last?time:null
      if(this.arrived===null) return
    }
    const t=(time-this.arrived)/.24
    if(t<0 || t>=1) {
      this.strength.value=1
      this.arrived=null
    } else this.strength.value=t*t*(3-2*t)
  }

  expire(frame) {
    if(this.active && frame-this.used>300) this.release()
  }

  release() {
    this.active?.abort()
    this.active=null
    this.retry=0
    this.strength.value=0
    this.arrived=this.lastTime=undefined
    for(const key of this.slots) {
      const texture=this.u[key].value
      if(!texture) continue
      texture.dispose()
      texture.image.close()
      this.u[key].value=null
    }
    this.owner.textureBytes-=this.bytes
    this.bytes=0
  }
}
