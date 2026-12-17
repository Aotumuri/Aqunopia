import { coastalRock } from './coast.ts'

// The foot is old and porous. Younger rims overgrow a broken oxidized
// surface. Map scales follow the water column across adjacent meshes.
const corrosion=`
vec4 veinAt(sampler2D field,vec3 p,vec3 w) {
  return texture(field,p.zy)*w.x+texture(field,p.xz)*w.y+texture(field,p.xy)*w.z;
}
`

const growth=`
vec3 off=-vViewPosition*mat3(viewMatrix);
vec3 mineralSite=uEye+off;
vec3 axis=normal*mat3(viewMatrix);
float distanceToRock=length(off);
vec3 plane=axis*axis;
plane*=plane;
plane/=max(.001,dot(plane,vec3(1.)));
vec4 rind=veinAt(uAtlas,mineralSite*cycles(.701),plane);
vec3 strataPos=mineralSite*vec3(cycles(.772),cycles(2.496),cycles(.598));
vec4 bands=veinAt(uAtlas,strataPos+.074*rind.gra,plane);
vec4 pores=veinAt(uAtlas,mineralSite*cycles(3.423)+.056*bands.rgr,plane);
vec4 grain=veinAt(uAtlas,mineralSite*cycles(7.885)+.046*pores.ggr,plane);
float voids=1.-smoothstep(.264,.441,.142*bands.g+.393*pores.r+.27*grain.g+.195*grain.a);
float layer=.32*rind.r+.321*bands.r+.146*pores.g+.216*grain.r;
float coat=smoothstep(.378,.617,layer+.08*axis.y);
float vein=smoothstep(.595,.714,.329*pores.g+.249*grain.r+.41*bands.g+.081*grain.a);
float pale=smoothstep(.22,.66,diffuseColor.g+layer-.451);
float tarnish=smoothstep(.529,.661,.416*rind.g+.39*bands.r+.149*grain.r+.121*pores.a);
vec3 crust=mix(vec3(.046,.057,.062),vec3(.233,.254,.233),coat);
crust=mix(crust,vec3(.372,.173,.052),tarnish*(1.-pale));
vec3 salts=mix(vec3(.261,.288,.279),vec3(.869,.918,.877),coat);
vec3 deposit=mix(crust,salts,pale);
vec3 ore=mix(diffuseColor.rgb,deposit,.642);
ore=mix(ore,vec3(.57,.548,.411),vein*.67);
roughnessFactor=.54+.247*coat+.17*voids;
metalnessFactor=.163*(1.-pale)+.114*vein;
float fissure=1.;
float wear=uCoast*(1.-smoothstep(5.,16.,distanceToRock));
if(wear>0.) {
  vec3 rock=outcrop(mineralSite*cycles(1.97)*2.,axis,roughnessFactor,wear);
  float matrix=dot(rock,vec3(.304,.543,.153));
  fissure=mix(1.,clamp(.071+4.19*matrix,.123,1.82),wear);
}
float grains=.107+.453*pores.g+.621*grain.a+.553*grain.r;
diffuseColor.rgb=ore*grains*(1.-.835*voids)*fissure;
vec3 cleavage=vec3(pores.ra,grain.g)-.5;
vec3 grit=vec3(bands.g,grain.ar)-.5;
vec3 slope=.741*cleavage+.57*grit;
normal=normalize(mat3(viewMatrix)*(axis+slope-axis*dot(axis,slope)));
`

export function sulfide(shader) {
  shader.fragmentShader=corrosion+coastalRock+shader.fragmentShader
  shader.fragmentShader=shader.fragmentShader
    .replace('#include <lights_physical_fragment>',growth+'\n#include <lights_physical_fragment>')
    .replace('#include <opaque_fragment>',`
#ifdef USE_COLOR_ALPHA
outgoingLight*=vColor.a;
#endif
#include <opaque_fragment>`)
}
