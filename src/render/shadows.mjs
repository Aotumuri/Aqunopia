import * as T from 'three'
import { solar, sunCasters } from './occlusion.mjs'
import { surfaceVS } from './surface.ts'
import { occluderFS } from './shade.ts'

function releaseShadow(light) {
  if(!light) return
  const shadow=light.shadow
  shadow.dispose()
  shadow.map=shadow.mapPass=null
  shadow.needsUpdate=false
}

// Only the directional pass needs a camera-sized field. The local shadow
// already has a world-space emitter and can be reused by the receiver.
export class Shadows {
  sun=new T.DirectionalLight(0xffffff,0)
  // The volume always follows the directional map. A lamp may take
  // over the terrain sampler without moving this orthographic field.
  daylight={
    uShadeWeight:{value:0},uProjection:{value:this.sun.shadow.matrix},
    uOccluders:{value:null},
  }
  source=null
  values={
    uShade:{value:0},uShadeWeight:{value:0},uProjection:{value:new T.Matrix4()},
    uSource:{value:new T.Vector3()},uTexel:{value:new T.Vector2()},
    uOccluders:{value:null},
    uFloodMap:{value:null},uFloodStep:{value:new T.Vector2()},
    uFloodProjection:{value:new T.Matrix4()},
  }

  constructor(r,shader,u) {
    u.uShade=this.values.uShade
    r.shadowMap.enabled=true
    r.shadowMap.type=T.PCFSoftShadowMap
    r.shadowMap.autoUpdate=false
    this.depth=[false,true].map(value=>shader(surfaceVS,occluderFS,
      {...u,uInstanced:{value}},{defines:{OCCLUDER:1},side:T.DoubleSide}))
    this.sun.castShadow=true
    this.sun.shadow.autoUpdate=false
    const shadow=this.sun.shadow
    Object.assign(shadow.camera,{left:-18,right:18,top:18,bottom:-18,near:.5,far:102})
    shadow.camera.updateProjectionMatrix()
    shadow.normalBias=.018
    shadow.bias=-.00016
    shadow.mapSize.set(1024,1024)
  }

  attach(r,scene,u,rig,detail) {
    const sea=u.uSea.value
    this.clearDaylight()
    this.source=null
    this.inspection=detail && rig?.lamp?.intensity ? rig.lamp.shadow : null
    const invalidated=r.shadowMap.needsUpdate
    if(this.inspection?.needsUpdate) r.shadowMap.needsUpdate=true
    this.values.uShade.value=0
    if(!detail) return
    // Beyond the last contributing depth, leave a margin for an ascent.
    if(sea.x>105 && this.sun.shadow.map) releaseShadow(this.sun)
    if(rig?.key.castShadow) {
      this.source=rig.key
      this.values.uShade.value=2
      this.values.uShadeWeight.value=rig.key.shadow.intensity
      this.values.uSource.value.copy(rig.key.position)
      if(!solar(sea)) return
    }
    const sun=this.sun,light=u.uSun.value
    const target=sun.target.position
    const dark=!solar(sea)
    if(dark && !rig) return
    sun.intensity=rig?.sun.intensity??0
    if(rig) {
      sun.color.copy(rig.sun.color)
      scene.remove(rig.sun)
    }
    scene.add(sun,sun.target)
    // Keep the same directional program at dusk and below the light
    // field. There is no depth update or receiver lookup in the dark.
    if(dark) {
      target.set(0,0,0)
      sun.position.copy(rig.sun.position)
      sun.shadow.intensity=0
      return
    }
    target.copy(u.uForward.value).multiplyScalar(7)
    // Snap in the light's transverse plane, not the view plane, to keep
    // the shadow footprint stable through slow camera translations.
    const right=new T.Vector3(light.z,0,-light.x).normalize()
    const up=new T.Vector3().crossVectors(light,right)
    const pixel=36/sun.shadow.mapSize.x
    for(const axis of [right,up]) {
      const x=axis.dot(u.uEye.value)+axis.dot(target)
      target.addScaledVector(axis,Math.round(x/pixel)*pixel-x)
    }
    sun.position.copy(target).addScaledVector(light,52)
    const direct=T.MathUtils.smoothstep(sea.y,.18,.33)*(1-T.MathUtils.smoothstep(sea.x,70,87))
    // PBR takes the directional map as well as any nearby spot.
    // Keep the existing single-source handover on terrain.
    sun.shadow.intensity=direct
    this.daylight.uShadeWeight.value=direct
    if(!this.source) {
      this.source=sun
      this.values.uShade.value=1
      this.values.uShadeWeight.value=direct*(rig?.dayShadow??1)
      this.values.uSource.value.copy(light)
    }
    // Stationary inspection and paused worlds can reuse a map exactly.
    // Refresh on any changed stream or transform, also at animation cadence.
    sunCasters(scene,sun,this.inspection,rig?.key.castShadow,u)
    const t=u.uFrame.value.x
    let key=0
    for(const o of scene.children) {
      if(!o.castShadow && !o.isGroup) continue
      key=(Math.imul(key,31)+(o.geometry?.id??o.id)*11+(o.userData.casters??o.count??o.geometry?.instanceCount??0))|0
    }
    const patch=sun.position
    const eye=u.uEye.value
    const refresh=!sun.shadow.map || t!==this.time || key!==this.key ||
      !this.eye?.equals(eye) || !this.patch?.equals(patch) || invalidated
    if(refresh) {
      this.time=t
      this.key=key
      this.patch=patch.clone()
      this.eye=eye.clone()
      r.shadowMap.needsUpdate=sun.shadow.needsUpdate=true
    }
  }

  clearDaylight() {
    this.daylight.uShadeWeight.value=0
    this.daylight.uOccluders.value=null
  }

  // Resolve once after the opaque pass even when no terrain was drawn.
  bindDaylight() {
    const field=this.daylight
    if(!field.uShadeWeight.value) return
    const map=this.sun.shadow.map
    if(map) field.uOccluders.value=map.texture
    else this.clearDaylight()
  }

  // Three creates the backing texture just before the primary color pass.
  bind=()=>{
    const s=this.source?.shadow,u=this.values
    const lamp=this.inspection
    u.uFloodMap.value=lamp?.map?.texture??null
    if(lamp?.map) {
      u.uFloodProjection.value.copy(lamp.matrix)
      u.uFloodStep.value.set(1/lamp.map.width,1/lamp.map.height)
    } else u.uFloodStep.value.set(0,0)
    if(!s?.map) {
      u.uShade.value=0
      u.uOccluders.value=null
      return
    }
    u.uProjection.value.copy(s.matrix)
    u.uOccluders.value=s.map.texture
    u.uTexel.value.set(1/s.map.width,1/s.map.height)
  }

  // Retained color and depth attachments including maps kept between
  // light changes. Four bytes each for RGBA8 and nominal depth storage.
  storage(rig) {
    const bytes=source=>{
      const map=source?.shadow.map
      return map?8*map.width*map.height:0
    }
    return {sun:bytes(this.sun),fixture:bytes(rig?.key),inspection:bytes(rig?.lamp)}
  }

  // Toggling a lamp can reuse its depth. Leaving the detailed preset
  // frees every map, including those from an earlier light selection.
  releaseMaps(rig) {
    for(const light of [this.sun,rig?.key,rig?.lamp]) releaseShadow(light)
    this.source=this.inspection=null
    this.clearDaylight()
    this.bind()
  }

  dispose() {
    this.sun.shadow.dispose()
    for(const mat of this.depth) mat.dispose()
  }
}
