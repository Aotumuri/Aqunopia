import * as T from 'three'
import { lattice, withinRange } from './volume.ts'

// Lights are immutable within a generated region. Compare references,
// never rounded camera positions or a serialized copy of the light field.
export class Volume {
  sources=[]
  bytes=0
  generation=0

  constructor(u,owner) {
    this.owner=owner
    this.u=u
    u.uGrid={value:null}
    u.uGridOrigin={value:new T.Vector3()}
    u.uGridScale={value:new T.Vector3()}
  }

  update(sources,eye,reach) {
    if(!withinRange(sources,eye,reach,this.bytes>0)) sources=[]
    const previous=this.sources
    if(sources.length!==previous.length || sources.some((v,i)=>v!==previous[i])) {
      this.release()
      if(!sources.length) return
      this.sources=sources
      const start=performance.now()
      const {data,origin,cell,width,height,depth}=lattice(sources)
      const tex=new T.Data3DTexture(data,width,height,depth)
      tex.magFilter=tex.minFilter=T.LinearFilter
      tex.needsUpdate=true
      this.origin=origin
      this.u.uGrid.value=tex
      this.u.uGridScale.value.set(1/(cell*width),1/(cell*height),1/(cell*depth))
      this.bytes=data.byteLength
      this.owner.textureBytes+=this.bytes
      this.generation+=performance.now()-start
    }
    if(this.bytes) this.u.uGridOrigin.value.copy(this.origin).sub(eye)
  }

  release() {
    this.u.uGrid.value?.dispose()
    this.u.uGrid.value=null
    this.u.uGridScale.value.set(0,0,0)
    this.owner.textureBytes-=this.bytes
    this.bytes=0
    this.sources=[]
  }
}
