import * as T from 'three'
import { ReflectedFronds } from './reflection.mjs'
import { surfaceVS } from './surface.ts'

const reflectFS=`
precision highp float;
uniform vec3 uSun;
uniform vec4 uSea,uZone;
in vec3 vColor,vNormal,vPoint,vUv;
flat in int vMat;
out vec4 pixel;
void main() {
  float range=length(vec3(vPoint.x,2.*uSea.x-vPoint.y,vPoint.z));
  vec3 n=normalize(vNormal);
  float diffuse=max(.0,dot(n,uSun));
  // Terrain packs geology in its three colour channels. Resolve the
  // two visible end members here, without the fine triplanar maps.
  vec3 base=vColor;
  if(vMat==0) {
    float bank=max(vColor.b,smoothstep(.39,.86,vUv.y+.22*vUv.x+.184));
    vec3 sand=vec3(.904,.846,.733);
    vec3 stone=vec3(.365,.384,.297);
    base=mix(sand,stone,smoothstep(.36,.811,bank))*clamp(vUv.z,.58,1.07);
  }
  vec3 c=base*(vec3(.19,.34,.38)*(.73+.25*n.y)+vec3(.79,.9,.84)*diffuse);
  vec3 trans=exp(-vec3(.106,.049,.035)*range);
  c=c*trans+vec3(.002,.124,.266)*(1.-trans);
  float coverage=.96-smoothstep(16.,51.,range)*.96;
  pixel=vec4(c*mix(1.,coverage,uZone.w),coverage);
}
`

// A small auxiliary camera looks at the actual banks and swimmers through
// the mean surface. Sample the reflected projection with each wave normal.
// It only covers the near field. Outside that footprint, return to haze.
export class Mirror {
  camera=new T.PerspectiveCamera()
  target=new T.WebGLRenderTarget(352,224,{
    minFilter:T.LinearMipmapLinearFilter,generateMipmaps:true,
  })
  clear=new T.Color()
  eye=new T.Vector3()
  direction=new T.Vector3()
  time=-Infinity
  submitted=[]

  constructor(shader,u) {
    this.camera.layers.set(2)
    this.materials=[false,true].map(value=>
      shader(surfaceVS,reflectFS,{...u,uInstanced:{value}},
        {defines:{REFLECTION:1},side:T.DoubleSide}))
    u.uMirror.value=this.target.texture
  }

  // Loading can replace a procedural swimmer or resize a school while
  // the clock is stopped. Retain only numbers, never the previous meshes.
  matches(children) {
    if(this.submitted.length!==2*children.length) return false
    for(let i=0;i<children.length;i++){
      const o=children[i]
      if(this.submitted[2*i]!==o.id ||
        this.submitted[2*i+1]!==(o.geometry?.instanceCount??o.userData.casters??0)) return false
    }
    return true
  }

  draw(r,scene,view,u,library) {
    const {camera,target}=this
    // The surface field still advances on every optical frame. Reproject
    // the last reflected image for small pose changes between captures.
    const now=u.uFrame.value.x
    const delta=u.uShift.value.copy(u.uEye.value).sub(this.eye)
    const stable=now>=this.time && now-this.time<.1 &&
      delta.lengthSq()<.42 && this.direction.dot(u.uForward.value)>.986
    if(stable && (now!==this.time || this.matches(scene.children))) return
    this.submitted.length=0
    this.time=now
    this.eye.copy(u.uEye.value)
    this.direction.copy(u.uForward.value)
    delta.set(0,0,0)
    camera.fov=2*Math.atan(Math.tan(view.fov*Math.PI/360)*1.52)*180/Math.PI
    camera.aspect=view.aspect
    camera.position.set(0,2*u.uSea.value.x,0)
    camera.up.set(-u.uUp.value.x,u.uUp.value.y,-u.uUp.value.z)
    const f=u.uForward.value
    camera.lookAt(f.x,camera.position.y-f.y,f.z)
    camera.near=.052
    camera.far=52
    camera.updateProjectionMatrix()
    camera.updateMatrixWorld()
    u.uReflection.value.multiplyMatrices(camera.projectionMatrix,camera.matrixWorldInverse)
    const changed=[]
    for(const o of scene.children) {
      this.submitted.push(o.id,o.geometry?.instanceCount??o.userData.casters??0)
      if(!o.layers.test(camera.layers)) continue
      const i=+o.geometry.isInstancedBufferGeometry||0
      changed.push(o,o.material)
      o.material=this.materials[i]
    }
    const alpha=r.getClearAlpha()
    r.getClearColor(this.clear)
    r.setRenderTarget(target)
    r.setClearColor(0x000000,0)
    r.clear()
    try {
      if(u.uZone.value.w>.001) {
        this.fronds??=new ReflectedFronds(u)
        this.fronds.render(scene,library,()=>r.render(scene,camera))
      } else r.render(scene,camera)
    } finally {
      r.setClearColor(this.clear,alpha)
      for(let i=0;i<changed.length;i+=2) changed[i].material=changed[i+1]
    }
  }
  dispose() {
    this.fronds?.dispose()
    this.target.dispose()
    for(const material of this.materials) material.dispose()
  }
}
