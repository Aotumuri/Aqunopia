import * as T from 'three'
import { overlaps } from './occlusion.mjs'
import { range } from './radials.mjs'

// A macro lens can see one small fork while the silhouette of its
// parent colony still covers the entire view. Bound whole groups of
// radial cups, including the longest finger in any orientation.
function regions({layout,source}) {
  const position=source.geometry.attributes.position
  const p=new T.Vector3(),cell=new T.Vector3(),map=new Map()
  let radius=0
  for(let j=0;j<position.count;j++) {
    p.fromBufferAttribute(position,j)
    radius=Math.max(radius,Math.hypot(p.x*1.078,p.y,p.z*1.078))
  }
  for(let i=0;i<layout.length;i+=8) {
    p.fromArray(layout,i)
    cell.copy(p).multiplyScalar(9).floor()
    const key=(cell.x*256+cell.y)*256+cell.z
    if(!map.has(key)) map.set(key,{box:new T.Box3(),span:0,sites:[]})
    const region=map.get(key)
    region.box.expandByPoint(p)
    region.span=Math.max(region.span,layout[i+3]*radius)
    region.sites.push(i)
  }
  const regions=[]
  for(const {box,span,sites} of map.values()) {
    sites.sort((a,b)=>layout[b+3]-layout[a+3])
    const lanes=new Float32Array(sites.length*8)
    const reach=new Float32Array(sites.length)
    for(const [index,first] of sites.entries()) {
      lanes.set(layout.subarray(first,first+8),index*8)
      reach[index]=range(layout[first+3])/source.scale.x+.0001
    }
    regions.push({box:box.expandByScalar(span+.00001),sites:lanes,reach})
  }
  return regions
}

// Keep one transform per nearby host. The template vertices and indices
// are shared. Only the visible portion of the local stream is uploaded.
function batch({source,copies},length,components) {
  const geometry=new T.BufferGeometry()
  geometry.setIndex(source.geometry.index)
  for(const [key,attribute] of Object.entries(source.geometry.attributes))
    geometry.setAttribute(key,attribute)
  const block=new T.InstancedInterleavedBuffer(new Float32Array(copies*8),8)
  block.setUsage(T.DynamicDrawUsage)
  geometry.setAttribute('localSite',new T.InterleavedBufferAttribute(block,4,0))
  geometry.setAttribute('localTurn',new T.InterleavedBufferAttribute(block,4,4))
  const cut=new T.InstancedBufferAttribute(new Float32Array(components),components)
  geometry.setAttribute('tierCut',cut.setUsage(T.DynamicDrawUsage))
  const obj=new T.InstancedMesh(geometry,source.material,1)
  obj.count=0
  obj.setColorAt(0,new T.Color())
  obj.instanceMatrix.setUsage(T.DynamicDrawUsage)
  obj.instanceColor.setUsage(T.DynamicDrawUsage)
  cut.meshPerAttribute=obj.instanceMatrix.meshPerAttribute=obj.instanceColor.meshPerAttribute=copies
  obj.receiveShadow=true
  obj.frustumCulled=obj.matrixAutoUpdate=false
  return {obj,cut,block,selected:new Uint32Array(length)}
}

// Bounding distance is a lower bound for every socket in a region.
function prefix({box,reach},eye) {
  const distance=box.distanceToPoint(eye)
  let lo=0,hi=reach.length
  while(lo<hi) {
    const mid=(lo+hi)>>1
    if(distance<reach[mid]) lo=mid+1
    else hi=mid
  }
  return lo*8
}

function refresh(draw,patches,frustum,matrix,eye) {
  const {block,selected,obj}=draw
  let changed=false
  for(let i=0;i<patches.length;i++) {
    const show=!frustum || overlaps(frustum,patches[i].box,matrix)?prefix(patches[i],eye):0
    if(show!==selected[i]) changed=true
    selected[i]=show
  }
  if(!changed) return
  let cursor=0
  for(let i=0;i<patches.length;i++) if(selected[i]) {
    const {sites}=patches[i]
    const n=selected[i]
    block.array.set(n===sites.length?sites:sites.subarray(0,n),cursor)
    cursor+=n
  }
  obj.count=cursor/8
  if(!cursor) return
  block.clearUpdateRanges()
  block.addUpdateRange(0,cursor)
  block.needsUpdate=true
}

export class RadialBeds {
  matrix=new T.Matrix4()
  p=new T.Vector3()
  tint=new T.Color()
  draws=[]
  count=0

  constructor(part,account,layered) {
    this.part=part
    this.account=account
    this.components=layered?2:1
    this.bytes=part.layout.byteLength+76+4*this.components
    this.patches=regions(part)
    this.inverse=new T.Matrix4()
    this.bounds=new T.Box3()
    for(const patch of this.patches) this.bounds.union(patch.box)
    this.limit=range(1)/part.source.scale.x+.001
  }

  submit(scene,host,visible,frustum) {
    const {matrix,p,tint}=this
    this.count=0
    let j=0
    for(let i=0;i<visible;i++) {
      host.getMatrixAt(i,matrix)
      p.setFromMatrixPosition(this.inverse.copy(matrix).invert())
      if(this.bounds.distanceToPoint(p)>this.limit ||
          (frustum && !overlaps(frustum,this.bounds,matrix))) continue
      if(!this.draws[j]) {
        this.draws[j]=batch(this.part,this.patches.length,this.components)
        this.account(this.bytes)
      }
      const draw=this.draws[j++]
      refresh(draw,this.patches,frustum,matrix,p)
      const {obj,cut}=draw
      if(!obj.count) continue
      this.count+=obj.count
      obj.setMatrixAt(0,matrix)
      host.getColorAt(i,tint)
      obj.setColorAt(0,tint)
      const coverage=host.geometry.attributes.tierCut
      if(this.components===2) cut.setXY(0,coverage.getX(i),coverage.getY(i))
      else cut.setX(0,coverage.getX(i))
      obj.instanceMatrix.needsUpdate=obj.instanceColor.needsUpdate=cut.needsUpdate=true
      scene.add(obj)
    }
  }

  dispose() {
    for(const {obj} of this.draws) {
      obj.removeFromParent()
      obj.geometry.dispose()
      obj.dispose()
    }
    this.account(-this.bytes*this.draws.length)
  }
}
