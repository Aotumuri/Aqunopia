import * as T from 'three'
import { Mat, STRIDE } from '../geometry/mesh.ts'

const attributes=['point','normal','albedo','info','flex']

// Only known stationary branches of surfaceVS may reuse a depth image.
// Check the whole interleaved stream once. Combined meshes can deform
// even when their very first surface is rigid.
function shadowLayout(vertices) {
  let turn=false
  for(let i=9;i<vertices.length;i+=STRIDE) {
    const m=vertices[i]
    if(m===Mat.sand || m===Mat.grit) turn=true
    else if(m!==Mat.stone && m!==Mat.carbonate && m!==Mat.coral && m!==Mat.shell &&
      !(m>=Mat.porcelain && m<=Mat.plankton)) return {rigid:false}
  }
  return {rigid:true,turn}
}

// Vertices are already in tile-local coordinates. Keep their interleaving
// intact. Frustum tests happen in double precision outside the renderer.
export function buffer(data, instanced, material, account) {
  const g=instanced ? new T.InstancedBufferGeometry() : new T.BufferGeometry()
  const small=data.vertices.length/STRIDE<=65535
  const indices=small ? new Uint16Array(data.indices) : data.indices
  const v=new T.InterleavedBuffer(data.vertices,STRIDE)
  for(let i=0;i<attributes.length;i++) {
    g.setAttribute(attributes[i],new T.InterleavedBufferAttribute(v,i===4?2:3,i*3))
  }
  g.setIndex(new T.BufferAttribute(indices,1))
  const object=new T.Mesh(g,material)
  object.layers.enable(2)
  object.frustumCulled=false
  object.matrixAutoUpdate=false
  const size=data.vertices.byteLength+indices.byteLength
  let stream, released=false
  let visible=0,shaded=0
  if(instanced) {
    Object.assign(object.userData,shadowLayout(data.vertices))
    object.onBeforeShadow=()=>{g.instanceCount=shaded}
    object.onAfterShadow=()=>{g.instanceCount=visible}
  }
  account(size)
  return {
    object,
    get bytes(){return size+(stream?.array.byteLength??0)},
    update(items,count,casters) {
      object.castShadow=casters>0
      object.userData.casters=casters
      shaded=casters
      visible=count
      if(stream?.array!==items) {
        if(stream) {
          // WebGL buffers cannot resize in place. Invalidate the old VAO and
          // both instance attributes before attaching the larger stream.
          g.dispose()
          account(-stream.array.byteLength)
        }
        stream=new T.InstancedInterleavedBuffer(items,8).setUsage(T.DynamicDrawUsage)
        g.setAttribute('center',new T.InterleavedBufferAttribute(stream,4,0))
        g.setAttribute('pose',new T.InterleavedBufferAttribute(stream,4,4))
        account(items.byteLength)
      }
      g.instanceCount=count
      stream.clearUpdateRanges()
      stream.addUpdateRange(0,count*8)
      stream.needsUpdate=true
    },
    dispose() {
      if(released) return
      released=true
      account(-this.bytes)
      object.removeFromParent()
      g.dispose()
    },
  }
}
