import * as T from 'three'

const local=new T.Matrix4(), box=new T.Box3(), sphere=new T.Sphere()

const metric=x=>Math.round(x*1e4)

// Three reuses an opaque depth material between objects and sessions.
// A diffuse sampler left in that program can outlive its decoded bitmap.
// Only a cutout needs to sample color when writing the shadow silhouette.
export function silhouette(renderer,object,camera,light,geometry,depth) {
  if(depth.alphaTest>0 || depth.alphaHash) return
  depth.map=depth.alphaMap=null
}

function describe(entries,id,m,origin) {
  const a=m.elements
  // The shadow map is expressed in light space. Floating-origin movement
  // cancels out. Round only well below a texel of the smallest lit patch.
  entries.push([id,...a.slice(0,12),
    metric(a[12]-origin.x),metric(a[13]-origin.y),metric(a[14]-origin.z)].join(','))
}

function castInstances(object,frustum,source,entries) {
  const g=object.geometry
  if(!g.boundingBox) g.computeBoundingBox()
  const n=entries.length
  for(let i=0;i<object.userData.casters;i++) {
    object.getMatrixAt(i,local)
    box.copy(g.boundingBox).applyMatrix4(local)
    if(frustum.intersectsBox(box)) describe(entries,g.id,local,source)
  }
  // A new submit restores castShadow before every view.
  object.castShadow=entries.length!==n
}

// Refuse reuse when a moving caster can enter the beam. The common case
// here is a static local light surrounded by rigid modular parts.
export function localSignature(scene,light,eye) {
  const frustum=light.shadow.getFrustum(),p=light.position
  const target=light.target.position
  const entries=[]
  for(const object of scene.children) {
    if(object.isGroup) {
      if(frustum.intersectsBox(box.setFromObject(object))) return null
      continue
    }
    if(!object.castShadow || object.isLight) continue
    if(object.isInstancedMesh) {
      if(object.customDepthMaterial) return null
      castInstances(object,frustum,p,entries)
    } else {
      const g=object.geometry
      if(!g?.boundingSphere || g.isInstancedBufferGeometry || object.isSkinnedMesh) return null
      sphere.copy(g.boundingSphere).applyMatrix4(object.matrix)
      if(frustum.intersectsSphere(sphere)) describe(entries,g.id,object.matrix,p)
    }
  }
  const pose=[eye.x+p.x,eye.y+p.y,eye.z+p.z,target.x-p.x,target.y-p.y,target.z-p.z,
    light.distance,light.angle].map(metric)
  return pose.join(',')+'|'+entries.sort().join('|')
}
