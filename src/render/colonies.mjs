import * as T from 'three'
import { frondProfile } from '../geometry/wake.ts'
import { paneLayer } from './glazing.mjs'
import { silhouette, visibleFirst } from './occlusion.mjs'
import { dissolve } from './dissolve.mjs'
import { radials } from './radials.mjs'
import { RadialBeds } from './beds.mjs'
import { flexible } from './fronds.mjs'
import { collect,fanBounds,featherBounds,repeat } from './rosettes.mjs'

// The instance buffers have a different lifetime from the imported GLB.
// The owning library disposes geometry, maps and materials only once.
export class Colonies {
  parts=[]
  count=0
  visible=0
  casts=true
  arriving=false
  shadowCopies=[]
  detail=[]
  capacity=0
  frame=new T.Matrix4()
  transform=new T.Matrix4()
  color=new T.Color()
  size=new T.Vector3()

  constructor(root,account,sway,paired=false,layered=false,id=0) {
    this.profile=frondProfile[id-id%10]
    this.layered=layered
    this.paired=paired
    this.account=account
    this.all=collect(root)
    this.beds=[]
    const prepared=new Set()
    // Stationary lateral cups have the same frame as the skeleton.
    // They resolve only in close colour views. The skeleton casts.
    this.parts=this.all.filter(part=>{
      const m=part.source.material
      if(m.name!=='m76') return true
      if(!paired || sway || !part.layout) throw Error('Invalid radial placement')
      if(!prepared.has(m)) {
        dissolve(m,layered)
        radials(m,part.source.scale.x)
        prepared.add(m)
      }
      this.beds.push(new RadialBeds(part,account,layered))
      return false
    })
    if(this.beds.length && (this.parts.length!==1 ||
        this.beds.some(b=>!b.part.matrix.equals(this.parts[0].matrix))))
      throw Error('Host and radial transforms differ')
    this.stride=0
    this.depth=new Map()
    for(const part of this.parts){
      const {source,layout}=part
      if(sway) part.shadowBounds=featherBounds(part)??fanBounds(part)
      this.stride+=(layered?84:paired?80:76)+(layout?.length??0)*4
      const m=source.material
      if(prepared.has(m)) continue
      prepared.add(m)
      if(paired) dissolve(m,layered)
      if(sway) {
        const depth=flexible(m,sway)
        // Preserve the moving geometry when splitting the cast coverage.
        if(paired && depth.userData.stipe) dissolve(depth,layered)
        this.depth.set(m,depth)
      }
    }
  }

  // A compile-only stand-in must include both instance attributes. Leave
  // the persistent buffers unallocated until a complete batch is requested.
  sample() {
    const preview=new T.Group()
    for(const {source} of this.all) {
      const obj=new T.InstancedMesh(source.geometry,source.material,1)
      obj.setColorAt(0,this.color)
      preview.add(obj)
    }
    return preview
  }

  resize() {
    const capacity=Math.max(4,this.capacity*2)
    for(const part of this.parts) {
      const {geometry,material}=part.source
      const obj=new T.InstancedMesh(geometry,material,capacity)
      if(this.paired) {
        // A paired batch owns its geometry and tier stream. Release
        // the old VAO and its cut buffer before replacing the stream.
        const old=geometry.getAttribute('tierCut')
        const size=this.layered?2:1
        const cuts=new T.InstancedBufferAttribute(new Float32Array(capacity*size),size)
        if(old) {
          cuts.array.set(old.array)
          geometry.dispose()
        }
        geometry.setAttribute('tierCut',cuts.setUsage(T.DynamicDrawUsage))
      }
      if(material.name==='m82') obj.layers.set(paneLayer)
      obj.receiveShadow=true
      obj.onBeforeShadow=(r,o,c,s,g,d)=>{
        const light=s?.userData,data=obj.userData
        obj.count=light?.inspection?data.inspection:light?.simultaneous?data.fixture:data.casters
        silhouette(r,o,c,s,g,d)
      }
      obj.onAfterShadow=()=>{obj.count=part.visible}
      obj.customDepthMaterial=this.depth.get(material)
      if(part.shadowBounds) obj.userData.shadowBounds=part.shadowBounds
      if(obj.customDepthMaterial?.userData.stipe) {
        obj.userData.stipe=true
        obj.userData.profile=this.profile
      }
      obj.frustumCulled=false
      obj.matrixAutoUpdate=false
      obj.instanceMatrix.setUsage(T.DynamicDrawUsage)
      obj.setColorAt(0,this.color)
      obj.instanceColor.setUsage(T.DynamicDrawUsage)
      if(part.layout) repeat(obj,part,capacity)
      if(part.obj) {
        obj.instanceMatrix.array.set(part.obj.instanceMatrix.array)
        obj.instanceColor.array.set(part.obj.instanceColor.array)
        part.obj.dispose()
      }
      part.obj=obj
    }
    this.account((capacity-this.capacity)*this.stride)
    this.capacity=capacity
  }

  plant(offset,yaw,size,tint,bank=0,cut=0,lens=0) {
    if(this.count===this.capacity) this.resize()
    this.frame.makeRotationY(yaw)
    if(bank) this.frame.multiply(this.transform.makeRotationX(bank))
    this.frame.scale(this.size.setScalar(size)).setPosition(offset.x,offset.y,offset.z)
    this.color.fromArray(tint)
    for(const {obj,matrix} of this.parts) {
      obj.setMatrixAt(this.count,this.transform.multiplyMatrices(this.frame,matrix))
      obj.setColorAt(this.count,this.color)
      if(this.layered) obj.geometry.attributes.tierCut.setXY(this.count,cut,lens)
      else if(this.paired) obj.geometry.attributes.tierCut.setX(this.count,cut)
    }
    this.count++
  }

  begin() {
    this.count=this.visible=0
    this.casts=true
    this.arriving=false
    this.shadowCopies.length=0
    this.detail.length=0
  }

  submit(scene,frustum,view=frustum,arrival=null) {
    this.visible=this.count
    for(const {offset,yaw,size,pitch,cut} of this.shadowCopies) this.plant(offset,yaw,size,[1,1,1],pitch,cut)
    for(const bed of this.beds) bed.submit(scene,this.parts[0].obj,this.visible,view)
    if(!this.count) return 0
    // During the short arrival, the light sees the same complementary
    // coverage as the camera. Restore reusable rigid depth afterwards.
    for(const part of this.parts) {
      const {obj,shadowBounds}=part
      // Repeated sites move in their parent frame. Compact whole
      // runs only when a bound includes the full animated colony.
      const eye=shadowBounds?view:part.layout?null:frustum
      obj.count=part.visible=part.copies*visibleFirst(obj,eye,this.visible,this.detail,shadowBounds)
      const casts=this.casts && !obj.layers.isEnabled(paneLayer)
      if(!obj.count && !casts) continue
      obj.customDepthMaterial=arrival??this.depth.get(obj.material)
      obj.castShadow=casts
      obj.userData.casters=casts?this.count*part.copies:0
      const streams=[obj.instanceMatrix,obj.instanceColor]
      if(this.paired) streams.push(obj.geometry.attributes.tierCut)
      for(const a of streams) {
        a.clearUpdateRanges()
        a.addUpdateRange(0,this.count*a.itemSize)
        a.needsUpdate=true
      }
      scene.add(obj)
    }
    return this.visible
  }

  dispose() {
    for(const {obj} of this.parts) {
      obj?.removeFromParent()
      obj?.dispose()
    }
    for(const bed of this.beds) bed.dispose()
    for(const depth of this.depth.values()) depth.dispose()
    this.account(-this.capacity*this.stride)
  }
}
