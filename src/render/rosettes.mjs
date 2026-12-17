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
    if(source.isInstancedMesh){
      // GLTFLoader composed each local TRS. Preserve the parent's scale
      // separately so the branch and attachments share a bend field.
      const layout=new Float32Array(source.count*8)
      const local=new T.Matrix4()
      for(let i=0;i<source.count;i++) {
        source.getMatrixAt(i,local)
        local.decompose(p,q,s)
        if(!(s.x>0) || Math.max(Math.abs(s.x-s.y),Math.abs(s.x-s.z))>.00001)
          throw Error('Invalid template scale')
        q.normalize()
        p.toArray(layout,i*8)
        layout[i*8+3]=s.x
        q.toArray(layout,i*8+4)
      }
      parts.push({source,matrix:source.matrixWorld.clone(),copies:source.count,layout})
      return
    }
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

// A moving colony can invalidate a fixed depth map even on the far
// side of the scene. Bound flexAxis in the same frame as its shader.
// The interval includes retraction and a direct pass by the observer.
export function featherBounds({source,layout}) {
  const m=source.material.name
  if(m!=='m59' && m!=='m60') return
  const g=source.geometry
  if(!g.boundingBox) g.computeBoundingBox()
  const {min,max}=g.boundingBox
  let x=Math.max(-min.x,max.x),h=Math.max(0,max.y),z=Math.max(-min.z,max.z)
  let low=min.y
  if(layout) {
    // Site quaternions can point in any direction. Bound the entire
    // moving tip before applying the parent's shear, once per layout.
    const span=1.215*Math.hypot(x,Math.max(-low,h),z)+.092
    x=h=z=0
    low=Infinity
    for(let i=0;i<layout.length;i+=8) {
      const d=layout[i+3]*span
      x=Math.max(x,Math.abs(layout[i])+d)
      z=Math.max(z,Math.abs(layout[i+2])+d)
      h=Math.max(h,layout[i+1]+d)
      low=Math.min(low,layout[i+1]-d)
    }
  }
  const side=1.124*x+.182*h*h+.17
  const lift=.32*(1.124*(x+.057*h*h+.024))**2
  const drift=z+.113*h*h+.937*h*x+.17
  return new T.Box3(new T.Vector3(-side,low-lift,-drift),
    new T.Vector3(side,h+lift,drift)).expandByScalar(.004)
}

// A fan bends only across its plane by h² times two waves of
// amplitude .061 and .028. Bound an open crown in any orientation,
// then bend the whole branch, including the highest moving tip.
export function fanBounds({source,layout}) {
  const m=source.material.name
  if(!/^m5[4-6]$/.test(m) && m!=='m71') return
  const g=source.geometry
  if(!g.boundingBox) g.computeBoundingBox()
  const bounds=g.boundingBox.clone()
  if(layout) {
    const p=new T.Vector3()
    let scale=0
    const radius=p.copy(bounds.min).negate().max(bounds.max).length()
    bounds.makeEmpty()
    for(let i=0;i<layout.length;i+=8) {
      bounds.expandByPoint(p.fromArray(layout,i))
      scale=Math.max(scale,layout[i+3])
    }
    bounds.expandByScalar(1.079*radius*scale)
  }
  const drift=.09*Math.max(0,bounds.max.y)**2
  bounds.min.z-=drift
  bounds.max.z+=drift
  return bounds.expandByScalar(.0002)
}
