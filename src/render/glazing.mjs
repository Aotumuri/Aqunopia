import * as T from 'three'
import { exchange } from './occlusion.mjs'

// Store the slope of the first optical coordinate in mesh units. The
// material restores the metric sampler and node scales after instancing.
// Accumulate in proportion to face area. Never weld across the returns.
export function fitWall(g,map) {
  const {position:p,uv}=g.attributes,index=g.index
  const accum=new Float32Array(4*p.count)
  const a=new T.Vector3(),b=new T.Vector3(),c=new T.Vector3()
  const n=new T.Vector3(),s=new T.Vector3(),u=new T.Vector3()
  for(let f=0;f<index.count;f+=3) {
    const i=index.getX(f),j=index.getX(f+1),k=index.getX(f+2)
    if(uv.getY(i)*map.repeat.y+map.offset.y>.5) continue
    a.fromBufferAttribute(p,i)
    b.fromBufferAttribute(p,j).sub(a)
    c.fromBufferAttribute(p,k).sub(a)
    const area=n.crossVectors(b,c).length()
    if(area<1.e-11) continue
    n.multiplyScalar(1/area)
    const t=uv.getX(i)
    s.crossVectors(c,n).multiplyScalar(uv.getX(j)-t)
    s.addScaledVector(u.crossVectors(n,b),uv.getX(k)-t).clampLength(0,area)
    for(const v of [i,j,k]){
      accum[v*4]+=s.x
      accum[v*4+1]+=s.y
      accum[v*4+2]+=s.z
      accum[v*4+3]+=area
    }
  }
  const slope=new T.BufferAttribute(new Int8Array(3*p.count),3,true)
  for(let i=0;i<p.count;i++){
    if(!accum[4*i+3]) continue
    s.fromArray(accum,4*i).multiplyScalar(1/accum[4*i+3])
    slope.setXYZ(i,s.x,s.y,s.z)
  }
  g.setAttribute('wedge',slope)
}

// Lower settings blend directly with the scene. On detailed frames the
// opaque colour and depth have already been resolved. Reuse both to
// offset the background alone and keep reflected highlights stationary.
export const paneLayer=3

export function drawPanes(r,scene,camera,u,target) {
  const mask=camera.layers.mask
  const lights=[]
  try {
    for(const o of scene.children) if(o.isLight && !o.layers.isEnabled(paneLayer)) {
      o.layers.enable(paneLayer)
      lights.push(o)
    }
    u.uPaneColor.value=target.texture
    u.uPaneDepth.value=target.depthTexture
    u.uPaneFar.value=camera.far
    camera.layers.set(paneLayer)
    r.clearDepth()
    r.render(scene,camera)
  } finally {
    camera.layers.mask=mask
    for(const light of lights) light.layers.disable(paneLayer)
    u.uPaneColor.value=u.uPaneDepth.value=null
    u.uPaneFar.value=0
  }
}

// Colour-only batches have no caster prefix to preserve. Keep every
// per-instance stream paired as the closest skin moves to the end.
const centre=new T.Vector3(),matrix=new T.Matrix4()

export function orderPanes(scene) {
  let panes,places,distance
  const list=scene.children
  for(let k=0;k<list.length;k++) {
    const o=list[k]
    if(!o.layers.isEnabled(paneLayer) || !(o.count>0)) continue
    if(!panes) {panes=[];places=[];distance=[]}
    const g=o.geometry
    if(!g.boundingBox) g.computeBoundingBox()
    for(let i=0;i<o.count;i++) {
      o.getMatrixAt(i,matrix)
      const d=g.boundingBox.getCenter(centre).applyMatrix4(matrix).lengthSq()
      let j=i
      while(j>0 && distance[j-1]<d) {
        exchange(o.instanceMatrix,j,j-1)
        exchange(o.instanceColor,j,j-1)
        if(g.attributes.tierCut) exchange(g.attributes.tierCut,j,j-1)
        distance[j]=distance[j-1]
        j--
      }
      distance[j]=d
    }
    o.userData.nearWall=distance[o.count-1]
    places.push(k)
    panes.push(o)
  }
  if(!panes) return 0
  // A batch may contain several shells on opposite sides of the
  // camera. Give precedence to the closest in each batch.
  panes.sort((a,b)=>b.userData.nearWall-a.userData.nearWall)
  for(let i=0;i<panes.length;i++) list[places[i]]=panes[i]
  return panes.length
}
