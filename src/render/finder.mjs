import * as T from 'three'
import { current } from './fronds.mjs'

// A narrow angular crop, only for a journal entry. Reuse the submitted
// position stream and the same current as the colour and shadow passes.
// Keep the depth from the final frame where the device supplies it.
const side=25, step=.007
const families=[60,70,300]
const vertexShader=`
void main() {
  #include <begin_vertex>
  #include <project_vertex>
}
`
const fragmentShader=`
uniform float family;
uniform vec2 extent;
uniform bool resolved;
uniform sampler2D surfaceDepth;
uniform float nearPlane;
void main() {
  float z=1./gl_FragCoord.w;
  if(z>16.) discard;
  if(resolved) {
    vec2 uv=.5+(gl_FragCoord.xy-${side}.0*.5)*${step}*.5/extent;
    float front=texture2D(surfaceDepth,uv).r;
    if(front+nearPlane*.024/(z*z)<gl_FragCoord.z) discard;
  }
  float mm=floor(z*1000.+.5);
  gl_FragColor=vec4(family,floor(mm/256.),mod(mm,256.),255.)/255.;
}
`

function material(id,u,shared,blade=false) {
  const m=new T.ShaderMaterial({vertexShader,fragmentShader,side:T.DoubleSide,
    uniforms:{...shared,family:{value:id/10},extent:u.uScale}})
  if(id!==60) {
    m.onBeforeCompile=shader=>current(shader,u,id===300,blade)
    m.customProgramCacheKey=()=>'finder-'+id+(blade?'-sheet':'')
  }
  return m
}

// Only submitted colour copies. The buried stone is not a holdfast.
export function hasFronds(library) {
  for(const id of library.populations.keys()) {
    if((id>=60 && id<=93) || (id>=300 && id<=303)) return true
  }
  return false
}

function groups(library) {
  const out=new Map()
  for(const id of library.populations.keys()) {
    const family=id-id%10
    const key=family===80 || family===90?70:family
    if(!families.includes(key)) continue
    const parts=library.records.get(id).group.parts
    for(const {obj,visible} of parts) {
      if(!visible || obj.material.name==='m08') continue
      const kind=obj.geometry.attributes._hinge?'blade'+key:key
      if(!out.has(kind)) out.set(kind,[])
      out.get(kind).push(obj)
    }
  }
  return out
}

export class Finder {
  bytes=side*side*8
  samples=new Uint8Array(side*side*4)
  scene=new T.Scene()
  crop=new T.PerspectiveCamera()
  shared={surfaceDepth:{value:null},resolved:{value:false},nearPlane:{value:0}}

  constructor(u) {
    this.target=new T.WebGLRenderTarget(side,side)
    this.scene.matrixWorldAutoUpdate=false
    this.materials=new Map(families.map(id=>[id,material(id,u,this.shared)]))
    for(const id of [70,300]) this.materials.set('blade'+id,material(id,u,this.shared,true))
  }

  capture({r,camera,library,target}) {
    const batches=groups(library)
    if(!batches.size || r.getContext().isContextLost()) return []
    const {crop,scene,shared}=this
    crop.copy(camera)
    crop.aspect=1
    crop.fov=Math.atan(step*side*.5)*360/Math.PI
    crop.updateProjectionMatrix()
    shared.surfaceDepth.value=target?.depthTexture??null
    shared.resolved.value=!!target
    shared.nearPlane.value=crop.near
    const previous=r.getRenderTarget()
    const color=r.getClearColor(new T.Color()),alpha=r.getClearAlpha()
    try {
      r.setRenderTarget(this.target)
      r.setClearColor(0)
      r.clear()
      for(const [id,objects] of batches) {
        // Borrow the original instances without detaching them from their
        // scene or moving any GPU buffers into the lifetime of this crop.
        scene.children=objects
        scene.overrideMaterial=this.materials.get(id)
        r.render(scene,crop)
      }
      r.readRenderTargetPixels(this.target,0,0,side,side,this.samples)
    } finally {
      scene.children=[]
      shared.surfaceDepth.value=null
      r.setClearColor(color,alpha)
      r.setRenderTarget(previous)
    }
    return this.points()
  }

  points() {
    const points=[],s=this.samples
    for(let i=0;i<s.length;i+=4) {
      const family=s[i]*10
      if(!this.materials.has(family)) continue
      const x=(i/4%side-(side-1)*.5)*step
      const y=(Math.floor(i/(4*side))-(side-1)*.5)*step
      const depth=(s[i+1]*256+s[i+2])*.001
      const offset=new T.Vector3(x,y,-1).applyQuaternion(this.crop.quaternion).multiplyScalar(depth)
      points.push({offset,family})
    }
    return points
  }

  dispose() {
    for(const m of this.materials.values()) m.dispose()
    this.target.dispose()
  }
}
