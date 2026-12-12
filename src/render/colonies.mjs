import * as T from 'three'
import { flexible } from './fronds.mjs'

// The instance buffers have a different lifetime from the imported GLB.
// The owning library disposes geometry, maps and materials only once.
export class Colonies {
  parts=[]
  count=0
  capacity=0
  frame=new T.Matrix4()
  transform=new T.Matrix4()
  color=new T.Color()
  size=new T.Vector3()

  constructor(root,account,sway) {
    this.account=account
    root.updateMatrixWorld(true)
    this.depth=new Map()
    root.traverse(o=>{
      if(!o.isMesh) return
      if(sway && !this.depth.has(o.material)) this.depth.set(o.material,flexible(o.material,sway))
      this.parts.push({source:o,matrix:o.matrixWorld.clone()})
    })
  }

  resize() {
    const capacity=Math.max(4,this.capacity*2)
    for(const part of this.parts) {
      const {geometry,material}=part.source
      const obj=new T.InstancedMesh(geometry,material,capacity)
      obj.castShadow=obj.receiveShadow=true
      obj.customDepthMaterial=this.depth.get(material)
      obj.frustumCulled=false
      obj.matrixAutoUpdate=false
      obj.instanceMatrix.setUsage(T.DynamicDrawUsage)
      obj.setColorAt(0,this.color)
      obj.instanceColor.setUsage(T.DynamicDrawUsage)
      if(part.obj) {
        obj.instanceMatrix.array.set(part.obj.instanceMatrix.array)
        obj.instanceColor.array.set(part.obj.instanceColor.array)
        part.obj.dispose()
      }
      part.obj=obj
    }
    this.account((capacity-this.capacity)*76*this.parts.length)
    this.capacity=capacity
  }

  plant(offset,yaw,size,tint) {
    if(this.count===this.capacity) this.resize()
    this.frame.makeRotationY(yaw).scale(this.size.setScalar(size)).setPosition(offset.x,offset.y,offset.z)
    this.color.fromArray(tint)
    for(const {obj,matrix} of this.parts) {
      obj.setMatrixAt(this.count,this.transform.multiplyMatrices(this.frame,matrix))
      obj.setColorAt(this.count,this.color)
    }
    this.count++
  }

  submit(scene) {
    if(!this.count) return 0
    for(const {obj} of this.parts) {
      obj.count=this.count
      for(const a of [obj.instanceMatrix,obj.instanceColor]) {
        a.clearUpdateRanges()
        a.addUpdateRange(0,this.count*a.itemSize)
        a.needsUpdate=true
      }
      scene.add(obj)
    }
    return this.count
  }

  dispose() {
    for(const {obj} of this.parts) {
      obj?.removeFromParent()
      obj?.dispose()
    }
    for(const depth of this.depth.values()) depth.dispose()
    this.account(-this.capacity*76*this.parts.length)
  }
}
