import * as T from 'three'

// A linked glTF source stores one mesh for each feeding state. Keep the
// original translations and positive uniform scales in the parent's frame.
// A colony can bend its branches and the feeding organs with the same field.
export function collect(root) {
  const parts=[],repeated=new Map()
  const q=new T.Quaternion(),p=new T.Vector3(),s=new T.Vector3()
  root.updateMatrixWorld(true)
  root.traverse(source=>{
    if(!source.isMesh) return
    if(source.material.name!=='m60'){
      parts.push({source,matrix:source.matrixWorld.clone(),copies:1})
      return
    }
    let part=repeated.get(source.geometry)
    if(!part){
      part={source,matrix:new T.Matrix4(),copies:0,layout:[]}
      repeated.set(source.geometry,part)
      parts.push(part)
    }
    source.matrixWorld.decompose(p,q,s)
    if(s.x<.0001 || Math.max(Math.abs(s.x-s.y),Math.abs(s.x-s.z))>.00001 ||
      source.material!==part.source.material) throw Error('Invalid local tissue transform')
    part.layout.push(p.x,p.y,p.z,s.x,q.x,q.y,q.z,q.w)
    part.copies++
  })
  return parts
}

// The local stream advances for every polyp. Matrix, colour and dissolve
// advance only after the whole set. Resize is the only time we upload the
// repeated coordinates. No CPU copies of individual mouths per frame.
export function repeat(obj,part,capacity) {
  const {copies,layout}=part
  const data=new Float32Array(capacity*layout.length)
  for(let i=0;i<capacity;i++) data.set(layout,i*layout.length)
  const block=new T.InstancedInterleavedBuffer(data,8)
  obj.geometry.setAttribute('localSite',new T.InterleavedBufferAttribute(block,4,0))
  obj.geometry.setAttribute('localTurn',new T.InterleavedBufferAttribute(block,4,4))
  obj.instanceColor.meshPerAttribute=obj.instanceMatrix.meshPerAttribute=copies
  const cut=obj.geometry.attributes.tierCut
  if(cut) cut.meshPerAttribute=copies
}
