import * as T from 'three'
import { random } from '../core/random.ts'
import { columnVS, columnFS } from './precipitate.ts'

// A small, filtered 3D lattice. The fragment shader transports three
// differently rotated octaves through each buoyant stream.
function eddies() {
  const next=random(8419),n=32
  const data=Uint8Array.from({length:n*n*n*4},()=>Math.floor(next()*256))
  const tex=new T.Data3DTexture(data,n,n,n)
  tex.magFilter=tex.minFilter=T.LinearFilter
  tex.wrapS=tex.wrapT=tex.wrapR=T.RepeatWrapping
  tex.needsUpdate=true
  return tex
}

function columns(capacity) {
  const geo=new T.InstancedBufferGeometry()
  const solid=new T.BoxGeometry(2,1,2).translate(0,.5,0)
  geo.setAttribute('position',solid.attributes.position)
  geo.setIndex(solid.index)
  const buffer=new T.InstancedInterleavedBuffer(new Float32Array(capacity*12),12)
  buffer.setUsage(T.DynamicDrawUsage)
  for(const [i,key] of ['throat','drift','flow'].entries())
    geo.setAttribute(key,new T.InterleavedBufferAttribute(buffer,4,i*4))
  return geo
}

export class Plumes {
  jets=[]
  count=0
  idle=0

  constructor(shader,u) {
    this.field=eddies()
    const mat=shader(columnVS,columnFS,{
      uDepth:u.uDepth,uFar:u.uFar,uEddies:{value:this.field},
      uForward:u.uForward,uFrame:u.uFrame,uFlood:u.uFlood,uAxis:u.uAxis,uEmitter:u.uEmitter,uSea:u.uSea,
    },{
      side:T.BackSide,depthTest:false,depthWrite:false,transparent:true,
      blending:T.CustomBlending,blendSrc:T.OneFactor,blendDst:T.OneMinusSrcAlphaFactor,
      blendSrcAlpha:T.ZeroFactor,blendDstAlpha:T.OneFactor,
    })
    this.mesh=new T.Mesh(columns(16),mat)
    this.mesh.frustumCulled=false
  }

  get bytes() {
    const g=this.mesh.geometry
    return this.field.image.data.byteLength+g.index.array.byteLength+
      g.attributes.position.array.byteLength+g.attributes.throat.data.array.byteLength
  }

  begin() {
    this.idle=this.count?0:this.idle+1
    this.count=0
  }

  add(p,radius,height,flow,phase,mass,fade,time) {
    const slot=this.jets[this.count]??={data:new Float32Array(12)}
    const freq=1/(32*Math.max(.103,4.12*radius))
    const speed=(.91+.23*Math.sin(phase))*freq
    // All octave frequencies have a common repeat of 100. Wrap before
    // converting the clock to float so late visits retain smooth motion.
    slot.distance=p.x*p.x+p.z*p.z+(p.y+height*.5)**2
    slot.data.set([p.x,p.y,p.z,radius,.764*flow.x,.764*flow.z,height,mass,
      phase,freq,time*speed%100,fade])
    this.count++
  }

  draw(r,camera) {
    const {mesh,count}=this
    if(!count) return
    let geo=mesh.geometry
    let stream=geo.attributes.throat.data
    if(count>stream.count) {
      geo.dispose()
      mesh.geometry=geo=columns(2**Math.ceil(Math.log2(count)))
      stream=geo.attributes.throat.data
    }
    const order=this.jets.slice(0,count).sort((a,b)=>b.distance-a.distance)
    for(let i=0;i<count;i++) stream.array.set(order[i].data,i*12)
    stream.clearUpdateRanges()
    stream.addUpdateRange(0,count*12)
    stream.needsUpdate=true
    geo.instanceCount=count
    r.render(mesh,camera)
  }

  dispose() {
    this.mesh.geometry.dispose()
    this.mesh.material.dispose()
    this.field.dispose()
  }
}
