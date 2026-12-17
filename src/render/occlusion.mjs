import * as T from 'three'
import { displacement, shootRadius } from '../geometry/wake.ts'
import { shadeLimit } from './penumbra.ts'

const local=new T.Matrix4(), box=new T.Box3(), sphere=new T.Sphere()

const metric=x=>Math.round(x*1e4)

// Three reuses an opaque depth material between objects and sessions.
// A diffuse sampler left in that program can outlive its decoded bitmap.
// Only a cutout needs to sample color when writing the shadow silhouette.
export function silhouette(renderer,object,camera,light,geometry,depth) {
  if(depth.alphaTest>0 || depth.alphaHash) return
  depth.map=depth.alphaMap=null
}

export function solar(sea) {
  return sea.x<=87 && sea.y>=.18
}

export function exchange(buffer,i,j) {
  const {array,itemSize}=buffer
  for(let k=0;k<itemSize;k++) {
    const a=i*itemSize+k,b=j*itemSize+k,tmp=array[a]
    array[a]=array[b]
    array[b]=tmp
  }
}

// Test the support point of the local box against each world plane.
// Transform the plane normal by the transpose of the instance's linear
// part. A second axis-aligned box around a rotated railing can include
// an entire empty corner. Preserve the former 2 mm world-space margin.
export function overlaps(frustum,bounds,matrix) {
  const {min,max}=bounds,m=matrix.elements
  for(const plane of frustum.planes) {
    const {x,y,z}=plane.normal
    const a=x*m[0]+y*m[1]+z*m[2]
    const b=x*m[4]+y*m[5]+z*m[6]
    const c=x*m[8]+y*m[9]+z*m[10]
    const offset=x*m[12]+y*m[13]+z*m[14]+plane.constant
    const pad=.002*(Math.abs(x)+Math.abs(y)+Math.abs(z))
    if(offset+a*(a<0?min.x:max.x)+b*(b<0?min.y:max.y)+c*(c<0?min.z:max.z)<-pad) return false
  }
  return true
}

// The fragment and shadow passes share an instance buffer. Keep the
// color pass in original order at the front and retain every offscreen
// caster behind it. Only use static bounds on rigid geometry.
export function visibleFirst(object,frustum,n,detail,bounds) {
  object.userData.detail=!!(!frustum && n && detail?.length)
  if(!n || !frustum) return n
  const g=object.geometry
  if(!g.boundingBox) g.computeBoundingBox()
  let seen=0
  for(let i=0;i<n;i++) {
    object.getMatrixAt(i,local)
    if(!overlaps(frustum,bounds??g.boundingBox,local)) continue
    // The input index still identifies the original request before
    // compacting matrices into their visible prefix.
    if(detail?.[i]) object.userData.detail=true
    if(i!==seen) {
      exchange(object.instanceMatrix,i,seen)
      exchange(object.instanceColor,i,seen)
      if(g.attributes.tierCut) exchange(g.attributes.tierCut,i,seen)
    }
    seen++
  }
  return seen
}

function describe(entries,id,m,origin) {
  const a=m.elements
  // The shadow map is expressed in light space. Floating-origin movement
  // cancels out. Round only well below a texel of the smallest lit patch.
  entries.push([id,...a.slice(0,12),
    metric(a[12]-origin.x),metric(a[13]-origin.y),metric(a[14]-origin.z)].join(','))
}

// Test the convex hull of the stations. Reject only when a single
// plane separates *all* of them, including the sweep of the visitor.
// A triangle can join vertices protected by different spheres.
function outside(profile,a,i,height,v,d) {
  const x=v.x*a[i]+v.y*a[i+1]+v.z*a[i+2]
  const y=v.x*a[i+4]+v.y*a[i+5]+v.z*a[i+6]
  const z=v.x*a[i+8]+v.y*a[i+9]+v.z*a[i+10]
  for(const s of profile) {
    if(d+x*s[0]+y*s[1]+z*s[2]+height*s[3]>=0) return false
  }
  return true
}

// The moving blades and stipe stay inside a sphere in shoot heights
// about mid-stalk. Add the largest wake displacement in world metres.
// Work backwards so an early visible copy can keep casting without
// sending any trailing distant forest to the light.
export function stipeLimit(obj,frustum,source,range) {
  const {profile}=obj.userData
  const a=obj.instanceMatrix.array
  for(let n=obj.userData.casters;n;n--) {
    const i=(n-1)*16
    const height=Math.hypot(a[i+4],a[i+5],a[i+6])
    const x=a[i+12]+.5*a[i+4],y=a[i+13]+.5*a[i+5],z=a[i+14]+.5*a[i+6]
    const radius=height*shootRadius+displacement
    if(source && (x-source.x)**2+(y-source.y)**2+(z-source.z)**2>(range+radius)**2) continue
    let hit=true
    for(const {normal:v,constant} of frustum.planes) {
      const d=v.x*x+v.y*y+v.z*z+constant
      if(d < -radius || profile && d<radius && outside(profile,a,i,height,v,
        v.x*a[i+12]+v.y*a[i+13]+v.z*a[i+14]+constant+displacement)) {
        hit=false
        break
      }
    }
    if(hit) return n
  }
  return 0
}

// A visible receiver lies on a positive combination of the four
// view corner rays. A caster adds another nonnegative displacement
// toward the source. Take just the supporting planes of that cone.
// Leave a margin for depth bias, shadow filtering and shaft sampling.
export function shadowCone(u) {
  const {x,y}=u.uScale.value
  const rays=[u.uSun.value]
  for(const i of [-x,x]) for(const j of [-y,y])
    rays.push(u.uForward.value.clone().addScaledVector(u.uRight.value,i).addScaledVector(u.uUp.value,j))
  const planes=[]
  for(let i=0;i<rays.length;i++) for(let j=0;j<i;j++){
    const n=new T.Vector3().crossVectors(rays[i],rays[j])
    if(n.lengthSq()<1e-12) continue
    n.normalize()
    let lo=0,hi=0
    for(const d of rays) {
      const q=n.dot(d)
      lo=Math.min(lo,q)
      hi=Math.max(hi,q)
    }
    if(lo< -1e-9 && hi>1e-9) continue
    if(hi<1e-9) n.negate()
    planes.push(new T.Plane(n,.493))
  }
  return planes
}

// Reuse a rigid bound or an envelope that already covers deformation.
// The paired streams store one instance transform for a run of copies.
function solidLimit(obj,volume) {
  const g=obj.geometry
  if(!g.boundingBox) g.computeBoundingBox()
  const bounds=obj.userData.shadowBounds??g.boundingBox
  const stride=obj.instanceMatrix.meshPerAttribute
  for(let n=obj.userData.casters/stride;n;n--) {
    obj.getMatrixAt(n-1,local)
    if(overlaps(volume,bounds,local)) return n*stride
  }
  return 0
}

// The mirror has already read the full stream. The hand light,
// fixed light and sun each retain their own prefix until resubmission.
export function sunCasters(scene,sun,inspection,fixed=false,u) {
  let volume
  for(const obj of scene.children) {
    if(!obj.castShadow || !obj.isInstancedMesh) continue
    const data=obj.userData
    if(!data.stipe && (!data.casters || obj.customDepthMaterial && !data.shadowBounds)) continue
    if(!volume) {
      sun.updateMatrixWorld()
      sun.target.updateMatrixWorld()
      sun.shadow.updateMatrices(sun)
      volume=sun.shadow.getFrustum()
      if(u) volume={planes:volume.planes.concat(shadowCone(u))}
    }
    data.casters=data.stipe?stipeLimit(obj,volume):solidLimit(obj,volume)
    obj.castShadow=data.casters>0 || !!(inspection && data.inspection) || !!(fixed && data.fixture)
  }
}

function castInstances(object,frustum,source,entries,range) {
  const g=object.geometry
  if(!g.boundingBox) g.computeBoundingBox()
  const bounds=object.userData.shadowBounds??g.boundingBox
  // A linked group advances its parent transform once for the entire
  // feeding surface. Both counts below are expressed in drawn copies.
  const stride=object.instanceMatrix.meshPerAttribute
  let limit=0
  for(let i=0;i<object.userData.casters/stride;i++) {
    object.getMatrixAt(i,local)
    if(!overlaps(frustum,bounds,local)) continue
    box.copy(bounds).applyMatrix4(local).expandByScalar(.002)
    if(box.distanceToPoint(source)>range) continue
    limit=(i+1)*stride
    if(entries) describe(entries,g.id,local,source)
  }
  return limit
}

// The procedural depth shader reads position, scale and the two rotations.
// A clast turns around the slope normal with the phase coordinate.
// The shadow subset is the leading prefix, even when the buffer grows.
function recordBatch(object,source,entries) {
  const g=object.geometry,a=g.attributes.center.data.array
  for(let i=0;i<object.userData.casters*8;i+=8) {
    entries.push([g.id,metric(a[i]-source.x),metric(a[i+1]-source.y),
      metric(a[i+2]-source.z),a[i+3],a[i+4],a[i+5],object.userData.turn?a[i+6]:0].join(','))
  }
}

// Only reuse a moving caster with an explicit matching animation sample.
// Static regions are keyed independently of simulation time.
export function localSignature(scene,light,eye,sample,keepTorch=false) {
  const {shadow,position:p}=light
  const target=light.target.position
  const inspection=shadow.camera.userData.inspection
  const frustum=shadow.getFrustum()
  const range=light.distance||Infinity
  let volume=frustum
  if(inspection) {
    // Projection still uses the source's full photometric range. Trim
    // the caster box to the last plane sampled by the receiver.
    const back=p.clone().sub(target).normalize()
    volume={planes:[...frustum.planes,new T.Plane(back,shadeLimit-back.dot(p))]}
  }
  const entries=[]
  // Dynamic casters invalidate the cached depth image, but rigid groups
  // outside the source still do not belong in that pass.
  let dynamic=false
  for(const object of scene.children) {
    if(object.isGroup) {
      if(frustum.intersectsBox(box.setFromObject(object))) dynamic=true
      continue
    }
    if(!object.castShadow || object.isLight) continue
    if(object.isInstancedMesh) {
      const data=object.userData,moving=object.customDepthMaterial
      const count=data.stipe?stipeLimit(object,volume,p,range):moving && !data.shadowBounds?data.casters:
        castInstances(object,volume,p,moving?null:entries,range)
      if(moving && count) dynamic=true
      // Leave the field available for the later solar pass when
      // all lights are on. Each submission restores the full stream.
      if(inspection) data.inspection=count
      else if(shadow.camera.userData.simultaneous) data.fixture=count
      else {
        data.casters=count
        object.castShadow=count>0 || (keepTorch && data.inspection>0)
      }
    } else {
      const g=object.geometry
      if(g?.isInstancedBufferGeometry && object.userData.rigid) {
        recordBatch(object,p,entries)
        continue
      }
      if(!g?.boundingSphere || g.isInstancedBufferGeometry || object.isSkinnedMesh) {
        dynamic=true
        continue
      }
      sphere.copy(g.boundingSphere).applyMatrix4(object.matrix)
      if(frustum.intersectsSphere(sphere)) describe(entries,g.id,object.matrix,p)
    }
  }
  if(dynamic && !sample) return null
  if(dynamic) entries.push(sample)
  const pose=[eye.x+p.x,eye.y+p.y,eye.z+p.z,target.x-p.x,target.y-p.y,target.z-p.z,
    light.distance,light.angle].map(metric)
  if(inspection) pose.push(...shadow.camera.up.toArray())
  return pose.join(',')+'|'+entries.sort().join('|')
}
