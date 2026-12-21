import { columnPitch, columnWidth } from '../world/water-mass.ts'
import { weatherPhases } from './windrow.ts'
import * as T from 'three'
import { aim } from './inspection.mjs'
import { seaLevel, sky } from '../world/ocean.ts'
import { smooth, unit, vec } from '../core/math.ts'
import { collect, cone, darkGain, defaultHalfAngle, fixture, localWeight, peakIntensity, reachScale } from './lights.ts'
import { waterIndex } from './interface.ts'
import { beamWeight } from './sunbeams.ts'
import { waterTexture } from './atlas.ts'

function atlas() {
  const {pixels,n}=waterTexture()
  const tex=new T.DataTexture(pixels,n,n,T.RGBAFormat)
  tex.generateMipmaps=true
  tex.magFilter=T.LinearFilter
  tex.minFilter=T.LinearMipMapLinearFilter
  tex.wrapS=tex.wrapT=T.RepeatWrapping
  tex.needsUpdate=true
  return tex
}

function columns() {
  const n=columnWidth
  const tex=new T.DataTexture(new Uint8Array(n*n),n,n,T.RedFormat)
  tex.minFilter=tex.magFilter=T.LinearFilter
  tex.needsUpdate=true
  return tex
}

function updateColumns(u,{eye,mass}) {
  const map=u.uColumns.value,uv=u.uColumnUV.value
  if(!mass) {
    uv.set(0,0,0)
    return
  }
  if(map.image.data!==mass.data || map.userData.revision!==mass.revision) {
    map.image.data=mass.data
    map.userData.revision=mass.revision
    map.needsUpdate=true
  }
  const scale=1/(columnWidth*columnPitch)
  uv.set(.5+(eye.x-mass.x)*scale,.5+(eye.z-mass.z)*scale,scale)
}

// The same uniforms feed background, particles, streamed geometry and
// imported surfaces. Only periodic field coordinates wrap at 4096 metres.
export function ocean() {
  const values={
    uColumns:columns(),uColumnUV:new T.Vector3(),
    uPaneColor:null,uPaneDepth:null,uPaneFar:0,
    uEmitter:new T.Vector3(),uAxis:new T.Vector3(),
    uRight:new T.Vector3(),uUp:new T.Vector3(),uForward:new T.Vector3(),
    uEye:new T.Vector3(),uSun:new T.Vector3(),uScale:new T.Vector2(),
    uMoon:new T.Vector4(),uLunar:new T.Vector4(),
    uPack:new T.Vector3(),uCover:null,
    uIncident:new T.Vector3(),uFocused:0,uSkylight:0,uWaves:null,uFocus:null,uMirror:null,uMirrored:0,
    uReflection:new T.Matrix4(),uShift:new T.Vector3(),
    uWeather:new Float32Array(4),
    uSea:new T.Vector4(),uZone:new T.Vector4(),uFrame:new T.Vector4(),
    uGain:0,uFlood:new T.Vector3(),uFixture:-1,uFixtureWeight:0,uHalfAngle:defaultHalfAngle,uLocalWeight:1,uAim:new T.Vector3(),
    uStems:0,uBurrows:new Float32Array(16),
    uConeEnd:0,uCones:new Float32Array(24),uPeaks:new Float32Array(6),
    uCount:0,uLights:new Float32Array(24),uColors:new Float32Array(18),uAtlas:atlas(),
  }
  return Object.fromEntries(Object.entries(values).map(([k,value])=>[k,{value}]))
}

// Incident directions lie in air. Use the same refraction limit for
// both sources, with the evening glow rising opposite the setting sun.
export function nocturne(phase) {
  const altitude=-Math.sin(phase)
  const w=smooth(-.04,.36,altitude)
  const above=unit(vec(-.82*Math.cos(phase),Math.max(0,altitude)*.89,.74))
  const x=above.x/waterIndex,z=above.z/waterIndex
  return {above,below:vec(x,Math.sqrt(1-x*x-z*z),z),w}
}

export function advance(u,view,f) {
  updateColumns(u,f)
  u.uStems.value=0
  const {phase,daylight,warm}=sky(f.time)
  // Refraction at the mean surface constrains the direct beam to the
  // visible sky window even at sunrise. Small waves modulate its irradiance.
  const incident=unit(vec(Math.cos(phase)*.73,.19+.57*Math.max(0,Math.sin(phase)),-.92))
  const x=incident.x/waterIndex, z=incident.z/waterIndex
  const sun=vec(x,Math.sqrt(1-x*x-z*z),z)
  const near=x=>x-Math.round(x/4096)*4096
  u.uEye.value.set(near(f.eye.x),f.eye.y,near(f.eye.z))
  u.uSun.value.copy(sun)
  u.uIncident.value.copy(incident)
  const {above,below,w}=nocturne(phase)
  u.uMoon.value.set(above.x,above.y,above.z,w)
  u.uLunar.value.set(below.x,below.y,below.z,w*Math.exp(-.021*Math.max(0,-f.eye.y)))
  u.uRight.value.copy(view.right)
  u.uUp.value.copy(view.up)
  u.uForward.value.copy(view.forward)
  aim(u)
  u.uScale.value.set(view.sx,view.sy)
  u.uSea.value.set(seaLevel(f.time)-f.eye.y,daylight,warm,f.water.silt)
  u.uSkylight.value=f.quality.detail && f.quality.rays ?
    beamWeight(u.uSea.value.x,daylight,f.water.cold) : 0
  u.uZone.value.set(f.water.cold,f.water.heat,f.water.forest,f.canopy??0)
  weatherPhases(u.uWeather.value,f.time)
  u.uFrame.value.set(f.time,+f.lamp,view.reach,+f.quality.rays)
  const depth=u.uSea.value.x
  u.uGain.value=darkGain(depth,w,f.lamp,f.lights??[],f.eye)
  // Share the aperture and intensity between the terrain and PBR path.
  const spread=smooth(17,72,depth)
  const angle=.619+.324*spread
  u.uFlood.value.set(Math.cos(angle),Math.cos(angle*.21),1.-.17*spread)
  const points=f.lights?.length ? collect(f.lights,f.eye) : []
  u.uCount.value=points.length
  const chosen=f.quality.detail && fixture(points)
  u.uLocalWeight.value=f.lights?.length?localWeight(f.lights,f.eye,f.quality.detail):1
  u.uFixture.value=chosen?chosen.index:-1
  u.uFixtureWeight.value=chosen?chosen.fade:0
  u.uHalfAngle.value=chosen?.halfAngle??defaultHalfAngle
  if(chosen) u.uAim.value.copy(chosen.target)
  u.uConeEnd.value=0
  points.forEach((light,i)=>{
    const {point:p,color,invRadius,fade}=light
    const rim=cone(light)
    if(rim) {
      u.uCones.value.set(rim,i*4)
      u.uConeEnd.value=i+1
    }
    u.uPeaks.value[i]=rim?peakIntensity(reachScale/invRadius):0
    u.uLights.value.set([p.x,p.y,p.z,invRadius],i*4)
    u.uColors.value.set([color[0]*fade,color[1]*fade,color[2]*fade],i*3)
  })
}
