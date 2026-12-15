// Keep a common metric projection on both sides of a weathered edge.
// World-space repeats wrap at the same origin as the rest of the scene.
// The mask is intrinsic to the mesh and survives translation and rotation.
const project=`
varying float vLoss;

vec3 layerColor(sampler2D source,vec3 p,vec3 w) {
  return w.x*texture2D(source,p.zy).rgb+w.y*texture2D(source,p.xz).rgb+w.z*texture2D(source,p.xy).rgb;
}

vec3 layerSlope(sampler2D source,vec3 p,vec3 w) {
  vec2 a=texture2D(source,p.zy).rg*2.-1.;
  vec2 b=texture2D(source,p.xz).rg*2.-1.;
  vec2 c=texture2D(source,p.xy).rg*2.-1.;
  return w.x*vec3(0.,a.y,a.x)+w.y*vec3(b.x,0.,b.y)+w.z*vec3(c,0.);
}
`

const color=`
vec3 wall=uEye-vViewPosition*mat3(viewMatrix);
vec3 facing=normalize(vNormal)*mat3(viewMatrix);
vec3 w=facing*facing;
w*=w;
w/=max(.00001,w.x+w.y+w.z);
vec3 mould=wall*cycles(.526);
vec3 stone=wall*cycles(1.838);
vec3 fragments=layerColor(map,stone,w);
float loss=smoothstep(.043,.83,vLoss+.59*(.687-fragments.g));
vec3 castColor=vec3(1.);
if(uStone>0.) {
  vec3 stock=layerColor(uStoneColor,mould,w);
  castColor=mix(castColor,clamp(.077+stock*vec3(4.36,4.88,5.47),.046,2.19),uStone);
}
diffuseColor.rgb*=mix(castColor,.372+.94*fragments,loss);
`

const relief=`
#ifdef USE_NORMALMAP_TANGENTSPACE
vec3 worn=layerSlope(normalMap,stone,w)*(.574+.11*(1.-fragments.g));
vec3 pores=vec3(0.);
if(uStone>0.) pores=layerSlope(uStoneNormal,mould,w)*1.291*uStone;
vec3 slope=mix(pores,worn,loss);
slope-=facing*dot(facing,slope);
normal=normalize(normal+mat3(viewMatrix)*slope*faceDirection);
#endif
`

export function delaminate(shader) {
  shader.vertexShader='attribute float _loss;\nvarying float vLoss;\n'+shader.vertexShader
    .replace('#include <begin_vertex>','#include <begin_vertex>\nvLoss=_loss;')
  shader.fragmentShader=project+shader.fragmentShader
    .replace('#include <map_fragment>',color)
    .replace('#include <normal_fragment_maps>',relief)
    .replace('#include <roughnessmap_fragment>',`
      float skin=.787;
      if(uStone>0.) skin=mix(skin,min(.96,.117+layerColor(uStoneRough,mould,w).r),uStone);
      float roughnessFactor=mix(skin,layerColor(roughnessMap,stone,w).g,loss);
    `)
}
