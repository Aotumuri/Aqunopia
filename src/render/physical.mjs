import * as T from 'three'
import { uniforms, optics } from './water.ts'
import { defaultHalfAngle, falloff, lighting, peakIntensity, penumbra, reachScale } from './lights.ts'
import { localSignature, solar } from './occlusion.mjs'
import { exponent, spotVisibility } from './penumbra.ts'
import { inspection, point } from './inspection.mjs'
import { sulfide } from './sulfide.mjs'
import { limestone } from './limestone.mjs'
import { porous } from './vase.mjs'
import { preview as previewMantle } from './mantle.mjs'
import { meander } from './meander.mjs'
import { rind } from './rind.mjs'
import { fixtures } from './fixtures.mjs'
import { solidFinish, weather } from './deposits.mjs'
import { reefskin } from './reefskin.mjs'
import { silver } from './silver.mjs'
import { pigment } from './pigment.mjs'
import { glacial } from './glacial.mjs'
import { gelatin } from './gel.mjs'
import { illuminateBlade } from './blades.mjs'
import { fanTissue, polypTissue } from './gorgonian.ts'
import { photocytes } from './feather.mjs'
import { focusLight } from './surface.ts'
import { filament } from './filament.mjs'
import { underwing } from './markings.mjs'
import { linkedSkin } from './programs.mjs'

// Import the same finite sightline, red attenuation, local scattering and
// moving concentration of sunlight as the procedural parts of the scene.
// The camera is always at the rebased origin. Standard shading is linear.
const lobes=T.ShaderChunk.lights_fragment_begin.replace(
  /getShadow\( spotShadowMap\[ i \][^)]*\)/,
  old=>'abs(spotLight.decay-'+exponent+')<.0001 ? poolShadow(spotShadowMap[ i ],'+
    '1./spotLightShadow.shadowMapSize,vSpotLightCoord[ i ],spotLightShadow.shadowBias,spotLight.coneCos) : '+old)

// Modulate just the directional source. Ambient return, bioluminescence
// and local lights should remain independent of a passing surface fold.
const directional=lobes.replace('getDirectionalLightInfo( directionalLight, directLight );',
  line=>line+'\n\t\tdirectLight.color *= directSun(geometryPosition);')

const opticalPass=`
${spotVisibility}
${uniforms}
${optics}
${lighting}
${focusLight}
float directSun(vec3 viewPos) {
  if(day<=.12) return 1.;
  vec3 p=viewPos*mat3(viewMatrix);
  float h=max(0.,depth-p.y);
  if(h>=84.) return 1.;
  return 1.+2.18*caustic(p+uEye,h)*day*(1.-.96*blocked(p,h));
}
vec3 underWater(vec3 light,vec3 viewPos,float presence,out float waterLength) {
  vec3 p=viewPos*mat3(viewMatrix);
  float d=max(.001,length(p));
  vec3 dir=p/d;
  waterLength=daylightPath(d,p.y);
  float h=max(0.,depth-p.y);
  float cover=blocked(p,h);
  float cone=illumination(p)*uFrame.y;
  light*=1.-vec3(.865,.73,.618)*cover*(1.-cone);
  // Smooth shoulder with linear shadows before encoding the display value.
  vec3 c=max(vec3(0.),light);
  c=(c*(2.05*c+.14))/(c*(2.14*c+.67)+.179);
  c=pow(c,vec3(.454545));
  float dim=smoothstep(39.,198.,depth);
  vec3 col=visibility(c,dir,d,dim,1.,presence);
  if(uCount>0 && depth>40.) col+=scatterLights(dir,d);
  return grade(col+shafts(dir,d)+lampHaze(dir,d),dir);
}
#undef day
#undef depth
#undef t
`

// A broad flood beside the eye cannot illuminate a few millimetres
// of metal like a point of infinite intensity. Bound its near response.
// Do not alter the falloff of directed work lights.
const beam=T.ShaderChunk.lights_pars_begin.replace(
  'getDistanceAttenuation( lightDistance, spotLight.distance, spotLight.decay )',
  'getDistanceAttenuation( abs(spotLight.decay-'+exponent+')<.0001 ? '+
    'sqrt(9.61+lightDistance*lightDistance) : lightDistance, spotLight.distance, spotLight.decay )')

// Soft growing tissue carries warm light around the curved limb.
// Diffuse color already contains the baked accessibility at each vertex.
const tissue=`
float sunHeight=max(0.,uSea.x-(-vViewPosition*mat3(viewMatrix)).y);
float wrap=clamp(.55+dot(normal,mat3(viewMatrix)*uSun)*.44,0.,1.);
float back=max(0.,dot(-normalize(vViewPosition),mat3(viewMatrix)*uSun));
outgoingLight+=diffuseColor.rgb*vec3(1.,.57,.36)*uSea.y
  *exp(-.044*sunHeight)*(.39+.42*wrap+.62*back*back);
#include <opaque_fragment>
`

// Thin coenenchyme catches skylight along the rims. Keep the shadowed
// side of a broad branch dark and let the near lamp recover its pigment.
// The smooth cornea carries a narrow, mobile image of the bright surface.
// Eye and iris share a curved cap. Derivatives widen subpixel glints.
const cornea=`
vec3 horizon=reflect(-normalize(vViewPosition),normal)*mat3(viewMatrix);
float blur=max(.003,.47*length(fwidth(horizon)));
float sunDist=length(horizon-uSun);
float high=max(0.,horizon.y);
float bright=exp(-sunDist*sunDist/(.013+blur*blur));
float windowLight=smoothstep(.57-blur,.68+blur,high);
float lightLevel=uSea.y*exp(-.034*uSea.x);
outgoingLight+=lightLevel*(vec3(.075,.19,.235)*windowLight+vec3(2.6)*bright);
#include <opaque_fragment>
`

// Light is housed behind ribbed glass. Attenuate along the bevel and
// preserve internal structure in the close lens and at oblique angles.
const diffuser=`
float face=max(dot(normal,normalize(vViewPosition)),0.);
float transmittance=smoothstep(.061,.88,face);
vec2 st=vNormalMapUv;
float filament=st.y*39.;
float lines=.5+.5*cos(filament*6.283185);
float relief=mix(.5,lines,1.-smoothstep(.06,.53,fwidth(filament)));
vec3 shade=texture(uAtlas,st*.57).rgb;
float pane=clamp((shade.r+shade.g)*.86+.23,.54,1.23);
totalEmissiveRadiance*=pane*(.24+transmittance*(1.05+1.14*relief));
totalEmissiveRadiance+=vec3(.32,.183,.086)*transmittance*relief*relief;
roughnessFactor=clamp(roughnessFactor*(.71+.91*shade.b),.124,.439);
#include <lights_physical_fragment>
`

// A channel is driven through instance color. Vertex green stores a delay
// and blue sets response width. No extra per-object uniform or draw loop.
const channel=`
#ifdef USE_COLOR_ALPHA
  float phase=vColor.r;
  float width=.014+.136*vColor.b;
  float x=(phase-vColor.g)/width;
  float level=exp(-x*x*(x>0. ? .57 : 1.81));
  float gate=smoothstep(0.,.042,min(phase,1.-phase));
  float facing=clamp(dot(normal,normalize(vViewPosition)),0.,1.);
  float edge=pow(1.-facing,3.);
  vec4 veil=texture(uAtlas,vNormalMapUv*2.19);
  float thread=(vNormalMapUv.x+.37*vNormalMapUv.y)*82.;
  float relief=cos(thread*6.283185)*(1.-smoothstep(.13,.54,fwidth(thread)));
  float pane=clamp(.14+.746*veil.r+.413*veil.g+.178*relief,.216,1.);
  float gleam=level*gate*pane;
  diffuseColor.rgb=vec3(.013,.059,.071)*(.55+veil.g);
  totalEmissiveRadiance*=vec3(.37,.54,.63)*(.061+.139*veil.r+2.94*gleam)*(.91-.61*edge);
  totalEmissiveRadiance+=vec3(.047,.092,.116)*edge+vec3(.283,.167,.081)*gleam*gleam;
  roughnessFactor=.092+.174*veil.g;
#endif
#include <lights_physical_fragment>
`

const cavity=`
#ifdef USE_COLOR_ALPHA
outgoingLight*=vColor.a;
#endif
#include <opaque_fragment>
`

const web=`
float shaft=vUv.x*40.;
float rib=abs(fract(shaft+.5)-.5);
float width=max(.014,.5*fwidth(shaft));
float k=mix(.04,.162,vUv.y);
float ridge=(1.-smoothstep(k-width,k+width,rib))*(1.-smoothstep(.27,.69,width));
float vein=cos(shaft*6.283185)*(1.-smoothstep(.21,.52,width));
outgoingLight*=.947+.169*ridge+.071*vein;
diffuseColor.a=clamp(.586+.21*ridge+.091*vein+.137*vUv.y,.36,.94);
#include <opaque_fragment>
`

export function immerse(m,u,soft=false,swimming=false,preview=false) {
  // The buried rock shares a mesh with a clasp, never its transmission.
  const ledge=m.name==='m63'
  const chimney=m.name==='m83'
  const carbonate=m.name==='m77'
  if(m.name==='m08' || ledge || carbonate || chimney) soft=false
  if(carbonate || chimney) m.side=T.FrontSide
  const pen=soft && (m.name==='m59' || m.name==='m60')
  const vase=soft && m.name==='m86'
  const mantle=soft && m.name==='m85'
  const folds=soft && m.name==='m84'
  const polyp=soft && m.name==='m71'
  const fan=soft && /^m5[4-6]$/.test(m.name)
  const leaf=soft && /^m(0[67]|6[125])$/.test(m.name)
  const solid=!soft && !swimming && solidFinish(m.name)
  // Closed stock faces out. The woven surface is one thin layer.
  if(solid) m.side=m.name==='m81'?T.DoubleSide:T.FrontSide
  if(solid && m.name==='m82') {
    // Keep the opaque receiver's distance for integration along the
    // water column. Only a front crossing contributes to the pane.
    m.transparent=true
    m.depthWrite=false
    m.blending=T.CustomBlending
    m.blendSrc=T.SrcAlphaFactor
    m.blendDst=T.OneMinusSrcAlphaFactor
    m.blendSrcAlpha=T.ZeroFactor
    m.blendDstAlpha=T.OneFactor
  }
  const ice=!soft && !swimming && /^m4[0-2]$/.test(m.name)
  if(ice) {
    const sheet=m.name==='m42'
    m.side=T.FrontSide
    if(sheet) {
      m.defines={...m.defines,USE_UV:1}
      m.transparent=true
      m.depthWrite=false
    }
  }
  const lens=!soft && !swimming && (m.name==='m22' || m.name==='m23')
  const guided=!soft && !swimming && m.name==='m25'
  if(guided) m.side=T.FrontSide
  const distant=soft && m.name==='m34'
  const gel=distant || swimming && /^m3[0-3]$/.test(m.name)
  if(distant) {
    m.side=T.DoubleSide
    m.depthWrite=false
    m.forceSinglePass=true
  } else if(gel) {
    m.opacity=1
    if(m.name==='m31') {m.transparent=true;m.depthWrite=false}
    if(m.name!=='m32') m.side=T.FrontSide
  }
  const reef=swimming && /^m(4[5-8]|5[78]|7[2-5])$/.test(m.name)
  const webbed=reef && /^m(47|58|7[45])$/.test(m.name)
  if(webbed || (reef && m.name==='m48')) m.defines={...m.defines,USE_UV:1}
  if(webbed) {m.transparent=true;m.depthWrite=false;m.forceSinglePass=true}
  const mirror=swimming && m.name==='m43'
  const hide=swimming && /^m(3[5-9]|44)$/.test(m.name)
  const tail=swimming && m.name==='m79'
  if(tail) {
    m.transparent=true
    m.side=T.FrontSide
    m.depthWrite=false
  }
  const disc=swimming && m.name==='m78'
  const eye=swimming && m.name==='m02'
  const fin=swimming && m.name==='m03'
  if(fin) m.defines={...m.defines,USE_UV:1}
  // A dormant directional slot keeps the linked program, but the
  // material should skip the filtered lookup until a shadow contributes.
  m.onBeforeRender=(renderer,scene,camera,geometry,obj)=>{
    obj.receiveShadow=u.uShade.value!==0 || !!u.uFrame.value.y
  }
  m.onBeforeCompile=function(shader){
    Object.assign(shader.uniforms,u)
    if((swimming || preview) && this===m) linkedSkin(m,shader.uniforms)
    fixtures(shader,solid)
    if(folds) meander(shader)
    if(mantle) previewMantle(shader)
    if(vase) porous(shader)
    if(polyp) shader.fragmentShader='varying vec4 vCalyx;\n'+shader.fragmentShader
    if(carbonate) limestone(shader)
    else if(chimney) sulfide(shader)
    else if(ledge) rind(shader)
    else if(solid) weather(shader,m.name)
    else if(ice) glacial(shader,m.name)
    else if(lens) shader.fragmentShader=shader.fragmentShader.replace('#include <lights_physical_fragment>',diffuser)
    else if(guided) shader.fragmentShader=shader.fragmentShader.replace('#include <lights_physical_fragment>',channel)
    else if(gel) gelatin(m,shader)
    else if(reef) reefskin(shader,m.name)
    else if(tail) filament(shader)
    else if(disc) underwing(shader,this)
    else if(mirror) silver(shader)
    else if(hide) pigment(shader,m.name)
    else if(pen) photocytes(shader)
    else if(leaf) illuminateBlade(shader,m.name)
    else if(soft || swimming) shader.fragmentShader=shader.fragmentShader.replace('#include <opaque_fragment>',
      eye?cornea:fin?web:polyp?polypTissue:fan?fanTissue:soft?tissue:cavity)
    shader.fragmentShader=shader.fragmentShader
      .replace('#include <lights_pars_begin>',beam)
      .replace('#include <lights_fragment_begin>',directional)
      .replace('void main() {',opticalPass+'\nvoid main() {')
      .replace('#include <tonemapping_fragment>','')
      .replace('#include <colorspace_fragment>',
        'float waterLength; gl_FragColor.rgb = underWater(gl_FragColor.rgb,-vViewPosition,'+(hide || eye || (swimming && m.name==='m01')?'opacity':'1.')+',waterLength);'+
        '\n#ifdef OPAQUE\ngl_FragColor.a=waterLength;\n#endif\n')
  }
  m.customProgramCacheKey=()=>chimney?'sulfide01':carbonate?'carbonate01':ledge?'rind01':reef?'reef-'+(m.name==='m73'?'m72':m.name):tail?'filament01':disc?'ray01':mirror?'silver01':ice?'glacial-'+m.name:solid?'deposits-'+m.name:lens?'diffuseLens':guided?'channel':gel?'gel-'+m.name:hide?'skin-'+m.name:eye?'cornea01':swimming && m.name==='m01'?'rim01':fin?'fin01':swimming?'cavity01':leaf?'blade-'+m.name:pen?'feather01':vase?'porous01':mantle?'mantlePreview':folds?'mantle01':polyp?'polyp01':fan?'fan01':soft?'tissue01':'ocean01'
}

// Angular incident radiance. The surface has bright narrow openings, the
// bottom returns subdued light. Keep the input in linear HDR for PMREM.
function environment() {
  const w=256,h=128,data=new Float32Array(w*h*4)
  for(let j=0;j<h;j++) for(let i=0;i<w;i++){
    const lat=(j/h-.5)*Math.PI,theta=i/w*Math.PI*2
    const u=Math.sin(lat),x=Math.cos(theta)*Math.cos(lat),z=Math.sin(theta)*Math.cos(lat)
    const window=2.86*Math.max(0,u)**4
      +6.8*Math.exp(-((x-.64)**2)*107-((z+.13)**2)*4)*Math.max(0,u)
    const wall=Math.exp(-((u-.37)**2)*171-((z-.83)**2)*8)
    const k=(i+j*w)*4
    data[k]=.057+window*.38+wall*.66
    data[k+1]=.115+window*.75+wall*.43
    data[k+2]=.141+window*.91+wall*.31
    data[k+3]=1
  }
  const map=new T.DataTexture(data,w,h,T.RGBAFormat,T.FloatType)
  map.mapping=T.EquirectangularReflectionMapping
  map.needsUpdate=true
  return map
}

// Use the radiance field at the eye for the weak environment return.
// Visible actors and their ordering change with culling and streaming.
// Direct illumination of surfaces comes from the fixtures themselves.
function broadReturn(u) {
  const points=u.uLights.value,colors=u.uColors.value
  let strongest=0
  for(let i=0;i<u.uCount.value;i++) {
    if(u.uPeaks.value[i]>0) continue
    const j=i*4,k=i*3
    const power=Math.max(colors[k],colors[k+1],colors[k+2])
    const d2=(points[j]**2+points[j+1]**2+points[j+2]**2)*points[j+3]**2
    strongest=Math.max(strongest,power/(1+d2/.238))
  }
  return Math.min(1,.728*strongest)
}

const lunarTint=new T.Color(.41,.786,1.)

export class Rig {
  ambient=new T.HemisphereLight(0x9ddfff,0x334452)
  sun=new T.DirectionalLight()
  lamp=inspection()
  key=new T.SpotLight(0xffffff,0,13,defaultHalfAngle,penumbra,falloff)
  map=environment()

  constructor() {
    const shadow=this.key.shadow
    shadow.mapSize.set(1024,1024)
    shadow.normalBias=.006
    shadow.bias=-.000134
    shadow.camera.near=.29
    this.key.castShadow=true
    this.key.shadow.autoUpdate=false
  }

  // A camera over open water has no active PBR lights. Compile the
  // incoming mesh for the ordinary directional pass before exposing it.
  // Clones never draw or take the lights away from the live scene.
  preview(shadows) {
    if(!this.standby) {
      const scene=this.standby=new T.Scene()
      scene.environment=this.map
      this.previewSun=this.sun.clone()
      this.previewLamp=this.lamp.clone()
      const key=this.key.clone()
      key.castShadow=false
      scene.add(this.ambient.clone(),this.previewSun,this.previewLamp,key)
    }
    this.previewSun.castShadow=this.previewLamp.castShadow=shadows
    return this.standby
  }

  light(r,scene,u,instances,shadows) {
    const {sun,ambient,lamp,key}=this
    const {x:h,y:day,z:warm}=u.uSea.value
    const daylight=day*Math.exp(-.022*h)
    const fixed=u.uFixture.value>=0
    key.angle=u.uHalfAngle.value
    if(fixed) this.fixture(u)
    else key.intensity=0
    key.castShadow=fixed && key.intensity>0 && shadows
    // The closest fixture takes the map only inside the local fade.
    // A tie can turn off its shadow while leaving both pools visible.
    key.shadow.intensity=u.uFixtureWeight.value
    this.dayShadow=u.uLocalWeight.value
    const lamps=this.dayShadow*broadReturn(u)
    scene.environment=this.map
    scene.environmentIntensity=.02+daylight*.73+lamps*.33
    ambient.intensity=.093+.78*daylight+.33*lamps
    sun.position.copy(u.uSun.value)
    const night=u.uLunar?.value
    sun.color.setRGB((1.+.26*warm)*Math.exp(-.017*h),1-.21*warm,1.-.4*warm)
    // Through the shelf replace the common exponential falloff with
    // separate rates. Each channel continues to dim with depth.
    const path=Math.max(0,Math.min(h,67)-14)
    const returnToDeep=1-T.MathUtils.smoothstep(h,67,104)
    const range=T.MathUtils.smoothstep(day,.18,.46)*path*returnToDeep
    sun.color.g*=Math.exp(.013*range)
    sun.color.b*=Math.exp(.019*range)
    sun.intensity=daylight*2.36
    if(night?.w>0) {
      const blend=1-T.MathUtils.smoothstep(day,.071,.18)
      sun.position.lerp(night,blend).normalize()
      sun.color.lerp(lunarTint,blend)
      sun.intensity+=.127*night.w
    }
    const torch=point(lamp,u,scene,shadows)
    scene.add(ambient,sun,key,key.target,lamp,lamp.target)
    if(!key.castShadow) return
    // A cached light map is stable in world space. Rebase its lookup every
    // frame even if no caster moved relative to the local light.
    key.updateMatrixWorld()
    key.target.updateMatrixWorld()
    key.shadow.updateMatrices(key)
    key.shadow.camera.userData.simultaneous=solar(u.uSea.value)
    const shape=localSignature(scene,key,u.uEye.value,undefined,torch)
    if(shape===null || shape!==this.signature || !key.shadow.map ||
      instances.some(item=>item.changed && item.obj.position.lengthSq()<225)) {
      this.signature=shape
      r.shadowMap.needsUpdate=key.shadow.needsUpdate=true
    }
  }

  fixture(u) {
    const {key}=this
    const i=u.uFixture.value
    key.position.fromArray(u.uLights.value,i*4)
    key.target.position.copy(u.uAim.value)
    key.color.fromArray(u.uColors.value,i*3)
    key.distance=reachScale/u.uLights.value[i*4+3]
    key.intensity=u.uFixtureWeight.value*peakIntensity(key.distance)
  }

  dispose() {
    this.map.dispose()
    this.key.shadow.dispose()
    this.lamp.shadow.dispose()
  }
}
