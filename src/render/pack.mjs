import * as T from 'three'
import { coverVS,coverFS,floeVS,floeFS } from './floe.ts'

const span=192,size=768
const cost=Math.ceil(size*size*4/3)

// A top view records optical depth, independent of sun position. Keep its
// texels in fixed world coordinates through camera motion, including the
// 4096 m wrap. No need to render a second view for a change of time.
export class IceCover {
  plates=[]
  signature=''
  clear=new T.Color()
  maskScene=new T.Scene()

  constructor(u,owner) {
    this.u=u
    this.owner=owner
  }

  add(model,p,visible) {
    const obj=model.object
    obj.matrix.setPosition(p.x,p.y,p.z)
    obj.matrixWorldNeedsUpdate=true
    obj.castShadow=false
    obj.layers.disable(2)
    this.plates.push({obj,visible})
  }

  setup(shader) {
    const opts={side:T.DoubleSide}
    this.mask??=shader(coverVS,coverFS,this.u,{...opts,depthTest:false,depthWrite:false})
    this.underside??=shader(floeVS,floeFS,this.u,opts)
    this.target=new T.WebGLRenderTarget(size,size,{format:T.RedFormat,depthBuffer:false,
      minFilter:T.LinearMipmapLinearFilter,generateMipmaps:true})
    this.owner.textureBytes+=cost
    this.u.uCover.value=this.target.texture
  }

  project(r,camera) {
    const scene=this.maskScene
    for(const {obj} of this.plates) {
      obj.material=this.mask
      scene.add(obj)
    }
    r.getClearColor(this.clear)
    const alpha=r.getClearAlpha()
    r.setRenderTarget(this.target)
    r.setClearColor(0,1)
    r.clear(true,false,false)
    r.render(scene,camera)
    r.setClearColor(this.clear,alpha)
    scene.clear()
  }

  render(shader,r,scene,camera) {
    if(!this.plates.length) {
      if(this.target) this.release()
      return
    }
    if(!this.target) this.setup(shader)
    const {x,z}=this.u.uEye.value
    const a=16*Math.round(x/16),b=16*Math.round(z/16)
    this.u.uPack.value.set(.5+(x-a)/span,.5+(z-b)/span,1/span)
    const key=a+','+b+'|'+this.plates.map(p=>p.obj.geometry.id).join(',')
    if(this.signature!==key) {
      this.project(r,camera)
      this.signature=key
    }
    for(const {obj,visible} of this.plates) if(visible) {
      obj.material=this.underside
      scene.add(obj)
    }
  }

  release() {
    this.plates.length=0
    this.signature=''
    if(!this.target) return
    this.target.dispose()
    this.target=null
    this.owner.textureBytes-=cost
    this.u.uPack.value.set(0,0,0)
    this.u.uCover.value=null
  }

  dispose() {
    this.release()
    this.mask?.dispose()
    this.underside?.dispose()
  }
}
