// Water leaves material on upward-facing surfaces. The larger stains
// are evaluated in world space so repeated meshes have different histories.
// The baked normal and metal/roughness channels preserve fine pits at hand
// distance. Increase diffuse reflection where deposits seal the substrate.
const deposits=`
vec3 relativePosition=-vViewPosition*mat3(viewMatrix);
vec3 site=relativePosition+uEye;
vec3 topNormal=normal*mat3(viewMatrix);
vec2 drain=vec2(site.x+site.z,site.y);
vec2 ledge=site.xz+site.y*vec2(.375,.25);
vec4 drift=texture(uAtlas,ledge*cycles(.0574));
vec4 film=texture(uAtlas,(drain+drift.rg*.154)*cycles(vec2(.41,.057)));
vec4 dust=texture(uAtlas,(ledge+film.bg*.039)*cycles(.517));
float upright=smoothstep(.29,.932,topNormal.y);
float wet=smoothstep(.43,.74,.47*drift.g+.32*film.r+.27*dust.g);
float tarnish=smoothstep(.503,.784,.397*drift.r+.406*film.g+.236*dust.r);
float silt=upright*smoothstep(.27,.72,.5*drift.r+.32*dust.b+.259*dust.g);
vec3 salt=mix(vec3(.158,.136,.101),vec3(.425,.412,.32),dust.g);
vec3 growth=mix(vec3(.036,.063,.048),vec3(.117,.229,.186),wet);
diffuseColor.rgb*=.69+.27*film.r+.38*dust.a+.213*drift.r;
diffuseColor.rgb=mix(diffuseColor.rgb,growth,tarnish*.59);
diffuseColor.rgb=mix(diffuseColor.rgb,salt,silt*.78);
roughnessFactor=mix(roughnessFactor,.872,max(silt,tarnish*.69));
metalnessFactor*=1.-max(silt,tarnish*.83);
normal=normalize(normal+mat3(viewMatrix)*(dust.rgb-vec3(.5))*(.038+.227*tarnish));
`

// Evaluate selected local emitters with the same physical BRDF as the
// main light. An extended source has finite radiance at its center.
const surrounding=`
for(int j=0;j<uCount;j++) {
  vec4 region=uLights[j];
  vec3 towards=(region.xyz-relativePosition)*region.w;
  float d2=dot(towards,towards);
  if(d2<1.43) {
    directLight.direction=mat3(viewMatrix)*(towards*inversesqrt(max(.000001,d2)));
    float energy=6.81*(1.-smoothstep(.36,1.43,d2))/(1.+22.*d2);
    directLight.color=uColors[j]*energy;
    directLight.visible=true;
    RE_Direct(directLight,geometryPosition,geometryNormal,geometryViewDir,
      geometryClearcoatNormal,material,reflectedLight);
    reflectedLight.indirectDiffuse+=diffuseColor.rgb*directLight.color*.036;
  }
}
`

export function weather(shader) {
  shader.fragmentShader=shader.fragmentShader
    .replace('#include <lights_physical_fragment>',deposits+'\n#include <lights_physical_fragment>')
    .replace('#include <lights_fragment_begin>','#include <lights_fragment_begin>\n'+surrounding)
    .replace('#include <opaque_fragment>',`
      #ifdef USE_COLOR_ALPHA
        outgoingLight*=vColor.a;
      #endif
      #include <opaque_fragment>
    `)
}
