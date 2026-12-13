import { volumeSampling } from './volume.ts'

export const oxidizes=kind=>kind==='m20' || kind==='m27'
export const solidFinish=kind=>oxidizes(kind) || ['m21','m24','m26','m28'].includes(kind)

// Water leaves material on upward-facing surfaces. The larger stains
// are evaluated in world space so repeated meshes have different histories.
// The baked normal and metal/roughness channels preserve fine pits at hand
// distance. Increase diffuse reflection where deposits seal the substrate.
const deposits=`
vec3 relativePosition=-vViewPosition*mat3(viewMatrix);
#ifdef REST_FINISH
vec3 site=vRest.xyz;
#else
vec3 site=relativePosition+uEye;
#endif
vec3 topNormal=normal*mat3(viewMatrix);
vec2 drain=vec2(site.x+site.z,site.y);
vec2 ledge=site.xz+site.y*vec2(.375,.25);
vec4 drift=texture(uAtlas,ledge*cycles(.0574));
vec4 film=texture(uAtlas,(drain+drift.rg*.154)*cycles(vec2(.41,.057)));
// Blue holds a solar focus pattern. Reusing it for sediment paints
// luminous cells even on unlit surfaces at depth.
vec4 dust=texture(uAtlas,(ledge+.039*film.gr)*cycles(.517));
vec4 grit=texture(uAtlas,(ledge+.13*drift.rg+.018*dust.rg)*cycles(2.431));
#ifdef REST_FINISH
float upright=smoothstep(.29,.932,vRest.w);
#else
float upright=smoothstep(.29,.932,topNormal.y);
#endif
float wet=smoothstep(.43,.74,.47*drift.g+.32*film.r+.27*dust.g);
float tarnish=smoothstep(.503,.784,.397*drift.r+.406*film.g+.236*dust.r);
float layer=.451*drift.r+.25*dust.g+.17*film.r+.113*grit.g+.068*dust.a;
float silt=upright*smoothstep(.404,.681,layer);
vec3 salt=mix(vec3(.104,.091,.074),vec3(.327,.31,.25),.64*dust.g+.36*grit.a);
vec3 growth=mix(vec3(.036,.063,.048),vec3(.117,.229,.186),wet);
diffuseColor.rgb*=.477+.337*film.r+.281*dust.a+.218*grit.a+.246*drift.r;
diffuseColor.rgb=mix(diffuseColor.rgb,growth,tarnish*.59);
diffuseColor.rgb=mix(diffuseColor.rgb,salt,silt*.69);
roughnessFactor=mix(roughnessFactor,.872,max(silt,tarnish*.69));
metalnessFactor*=1.-max(silt,tarnish*.83);
vec3 erosion=vec3(dust.rg,grit.g)-.5;
vec3 particulate=vec3(grit.ar,dust.a)-.5;
vec3 relief=erosion*(.08+.27*tarnish)+particulate*(.046+.256*silt);
#if defined(REST_FINISH) && defined(USE_NORMALMAP_TANGENTSPACE)
normal=normalize(normal+tbn*vec3(relief.xy,0.));
#else
normal=normalize(normal+mat3(viewMatrix)*relief);
#endif
`

const surrounding=`
if(uGridScale.x>0.) {
  vec3 lit=sampleVolume(relativePosition+topNormal*1.87);
  vec3 shade=sampleVolume(relativePosition-topNormal*2.37);
  vec3 indirect=max(.067*lit,.45*lit-.32*shade);
  reflectedLight.indirectDiffuse+=material.diffuseColor*indirect;
  reflectedLight.indirectSpecular+=material.specularColor*indirect*(.49+.4*roughnessFactor);
}
`

// Use the authored projection for tangent-space relief and the local
// drainage field to break repetition. Covered metal becomes dielectric.
const oxide=`
#ifdef USE_NORMALMAP_TANGENTSPACE
if(uWear>0.) {
  vec2 seam=vNormalMapUv*1.13+.023*(drift.gr-.5);
  vec3 paint=texture(uWearColor,seam).rgb;
  vec3 indent=texture(uWearNormal,seam).rgb*2.-1.;
  float etched=texture(uWearRough,seam).r;
  float attack=smoothstep(.007,.129,paint.r-paint.b);
  float weight=uWear*(1.-smoothstep(7.,22.,length(relativePosition)));
#ifdef REST_FINISH
  float patina=.12+.67*smoothstep(.42,.73,.68*film.g+.32*grit.g);
#else
  float patina=.19+.75*smoothstep(.27,.78,film.g*.56+drift.r*.49);
#endif
  float worn=weight*(1.-.81*silt)*patina;
  vec3 exposed=diffuseColor.rgb*(.47+paint*2.32);
  diffuseColor.rgb=mix(diffuseColor.rgb,mix(exposed,paint,attack*.82),worn);
  metalnessFactor*=1.-worn*attack;
  roughnessFactor=mix(roughnessFactor,etched,worn);
  normal=normalize(normal+tbn*vec3(indent.xy,0.)*(.52+patina)*weight*(1.-.56*silt));
}
#endif
`

// Cast mineral surfaces use their own scale and porosity. The grooves
// follow each form, while larger tide marks continue across the seams.
const concrete=`
#ifdef USE_NORMALMAP_TANGENTSPACE
if(uStone>0.) {
  vec2 form=vNormalMapUv;
  vec3 matrixTint=texture(uStoneColor,form).rgb;
  vec3 pores=texture(uStoneNormal,form).rgb*2.-1.;
  float coarse=texture(uStoneRough,form).r;
  float distanceFade=1.-smoothstep(9.,27.,length(relativePosition));
  float visible=uStone*distanceFade*(1.-.58*silt);
  vec3 fleck=clamp(.077+matrixTint*vec3(4.36,4.88,5.47),.046,2.19);
  diffuseColor.rgb*=mix(vec3(1.),fleck,visible);
  roughnessFactor=mix(roughnessFactor,clamp(coarse+.117,.44,.96),visible);
  normal=normalize(normal+tbn*vec3(pores.xy,0.)*(1.274*visible));
}
#endif
`

// Fast flowing water clears loose sediment. Keep fine abrasions attached
// to the local UV frame as these surfaces move through the light field.
const burnished=`
vec3 relativePosition=-vViewPosition*mat3(viewMatrix);
vec3 topNormal=normal*mat3(viewMatrix);
#ifdef USE_NORMALMAP_TANGENTSPACE
vec2 st=vNormalMapUv;
vec4 stain=texture(uAtlas,st*.88);
vec4 flecks=texture(uAtlas,st*3.07);
float oxide=smoothstep(.54,.79,stain.r*.52+stain.g*.24+flecks.g*.24);
float radial=length(st);
float bands=radial*213.;
float cutoff=1.-smoothstep(.12,.65,fwidth(bands));
float groove=sin(bands*6.2831853+flecks.r*.36)*cutoff;
float film=.44*stain.g+.33*flecks.r+.23*flecks.a;
vec3 rubbed=diffuseColor.rgb*vec3(1.23,1.43,1.51)*(.69+.83*film+.041*groove);
diffuseColor.rgb=mix(rubbed,vec3(.184,.089,.028),oxide*.58);
roughnessFactor=clamp(roughnessFactor*.78+.164*film+.16*oxide+.041*groove,.176,.683);
metalnessFactor=mix(.886,.27,oxide);
vec2 radialDir=st*inversesqrt(max(.000001,dot(st,st)));
normal=normalize(normal+tbn*vec3(radialDir*groove*.022+(flecks.rg-.5)*.088,0.));
#endif
`

export function weather(shader,kind) {
  const alloy=oxidizes(kind)
  if(kind==='m27' || kind==='m28') {
    // Preserve the metric position and the original up slope through
    // rigid motion. The column lengths undo glTF position quantization.
    const inputs='varying vec4 vRest;\n'
    shader.vertexShader=inputs+shader.vertexShader.replace('#include <begin_vertex>',`
      #include <begin_vertex>
      vec3 units=vec3(length(modelMatrix[0].xyz),length(modelMatrix[1].xyz),length(modelMatrix[2].xyz));
      vRest=vec4(position*units,normal.y);
    `)
    shader.fragmentShader='#define REST_FINISH\n'+inputs+shader.fragmentShader
  }
  const masonry=kind==='m26'
  const coating=kind==='m24'?burnished:deposits
  if(alloy) shader.fragmentShader=`
    uniform float uWear;
    uniform sampler2D uWearColor,uWearNormal,uWearRough;
  `+shader.fragmentShader
  if(masonry) shader.fragmentShader=`
    uniform float uStone;
    uniform sampler2D uStoneColor,uStoneNormal,uStoneRough;
  `+shader.fragmentShader
  shader.fragmentShader=volumeSampling+shader.fragmentShader
    .replace('#include <lights_physical_fragment>',coating+(alloy?oxide:masonry?concrete:'')+'\n#include <lights_physical_fragment>')
    .replace('#include <lights_fragment_begin>','#include <lights_fragment_begin>\n'+surrounding)
    .replace('#include <opaque_fragment>',`
      #ifdef USE_COLOR_ALPHA
        outgoingLight*=vColor.a;
      #endif
      #include <opaque_fragment>
    `)
}
