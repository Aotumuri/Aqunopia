import * as T from 'three'
import { MeshoptDecoder } from 'meshopt'
import { succession } from './succession.mjs'

// Approximate the diffuse energy of each original map while its pores
// and wrinkles load. Keep the lit and transmitted sides on the normal
// underwater shader. The first three surfaces belong to the holdfast.
const root=[['m06',.393,.128,.111,.024],['m07',.437,.301,.162,.055],['m08',.748,.113,.086,.072]]
const beds=[['m06',.458,.194,.166,.043],['m07',.361,.283,.164,.028]]
const solitary=[['m61',.393,.128,.111,.024],['m62',.325,.411,.324,.047]]

function surfaces(base) {
  return base===60?root:base===300?solitary:beds
}

function unpack(source,count,type,dim,stride=dim,index=false) {
  const output=new type(count*stride)
  MeshoptDecoder.decodeGltfBuffer(new Uint8Array(output.buffer),count,stride*type.BYTES_PER_ELEMENT,
    source,index?'TRIANGLES':'ATTRIBUTES')
  if(dim===stride) return new T.BufferAttribute(output,dim,!index)
  return new T.InterleavedBufferAttribute(new T.InterleavedBuffer(output,stride),dim,0,true)
}

function surface([n,m,triangles,position,normal,color,uv,...joints],slot) {
  const geo=new T.BufferGeometry()
  geo.setIndex(unpack(triangles,m,Uint16Array,1,1,true))
  geo.setAttribute('position',unpack(position,n,Int16Array,3,4))
  geo.setAttribute('normal',unpack(normal,n,Int8Array,3,4))
  geo.setAttribute('color',unpack(color,n,Uint8Array,4))
  if(uv){
    geo.setAttribute('uv',unpack(uv,n,Int16Array,2))
    const axes=['_hinge','_flex1','_flex2','_tip']
    for(let i=0;i<4;i++) geo.setAttribute(axes[i],unpack(joints[i],n,Int16Array,4))
  }
  return new T.Mesh(geo,surfaceMaterial(slot))
}

// Compilation needs the same vertex-alpha flag as the real mesh.
// The packet may still be out of range, so leave both streams empty.
export function frondSample(base) {
  const sample=new T.Group()
  for(const slot of surfaces(base)) {
    const geo=new T.BufferGeometry()
    geo.setAttribute('position',new T.BufferAttribute(new Int16Array(),3,true))
    geo.setAttribute('color',new T.BufferAttribute(new Uint8Array(),4,true))
    sample.add(new T.Mesh(geo,surfaceMaterial(slot)))
  }
  return sample
}

function surfaceMaterial([name,roughness,r,g,b]) {
  const mat=new T.MeshStandardMaterial({color:new T.Color(r,g,b),vertexColors:true,
    roughness,metalness:0,side:T.DoubleSide})
  mat.name=name
  return mat
}

export function young(base,parts) {
  const palette=surfaces(base)
  const group=new T.Group()
  if(base===60) group.scale.setScalar(.5)
  for(const [i,shape] of parts.entries()) group.add(surface(shape,palette[i]))
  return group
}

// A fourth local slot does not count as a decoded GLB and therefore
// cannot influence the next request or the resident tier search.
export function outlined(id) {
  const family=id-id%10
  return family>=60 && family<=90 || family===300
}

export function stand(library,id,rec,offset,yaw,size,tint,pitch,shadowOnly,branch) {
  const {records,frame,time,outlines}=library
  const entry=records.get(id)
  if(!entry) return false
  const base=id-id%10
  if(!rec) {
    if(!outlines.shapes) {
      void outlines.request()
      return true
    }
    rec=records.get(base+3)
    if(!rec) {
      let root
      try { root=young(base,outlines.shapes[base]) }
      catch { outlines.reject(); return true }
      rec=library.local(base+3,root)
      rec.sway=base!==60
    }
  }
  const track=branch??(entry.succession??={})
  succession(track,frame,time,rec.id,branch && id)
  const a=records.get(track.front),b=records.get(track.next)
  if(!a?.assets || !b?.assets) {
    // An aborted request may have invalidated a former neighbour.
    track.front=track.next=rec.id
    track.progress=track.cut=0
    return library.submit(rec,offset,yaw,size,tint,pitch,shadowOnly)
  }
  a.used=b.used=frame
  if(!track.cut) return library.submit(a,offset,yaw,size,tint,pitch,shadowOnly)
  library.submit(a,offset,yaw,size,tint,pitch,shadowOnly,-track.cut,'arrival')
  return library.submit(b,offset,yaw,size,tint,pitch,shadowOnly,track.cut,'arrival')
}
