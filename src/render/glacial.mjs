import { coastalRock } from './coast.ts'

// A single crystal field crosses the seams between accretions. Its
// stratification follows gravity. Avoid vertical stretch on the rock face.
const crystal=`
vec4 atlasIce(sampler2D field,vec3 p,vec3 w) {
  return texture(field,p.zy)*w.x+texture(field,p.xz)*w.y+texture(field,p.xy)*w.z;
}
`

const strata=`
vec3 offsetIce=-vViewPosition*mat3(viewMatrix);
vec3 site=offsetIce+uEye;
vec3 upNormal=normal*mat3(viewMatrix);
float sky=smoothstep(.17,.9,upNormal.y);
vec2 level=site.xz+site.y*vec2(.5,.75);
vec2 stepUV=vec2(site.x+site.z,site.y);
vec4 drift=texture(uAtlas,level*cycles(.314));
vec4 stria=texture(uAtlas,(stepUV+drift.gr*.086)*cycles(vec2(.41,1.575)));
vec3 plane=upNormal*upNormal;
plane*=plane;
plane/=max(.001,dot(plane,vec3(1.)));
vec4 spots=atlasIce(uAtlas,(site+.056*stria.grg)*cycles(.979),plane);
vec4 fines=atlasIce(uAtlas,(site+.023*spots.rgr)*cycles(1.546),plane);
vec3 ridges=vec3(stria.rg,spots.r)-.5;
vec3 grit=vec3(spots.ag,fines.a)-.5;
float air=1.;
#ifdef USE_COLOR_ALPHA
  air=vColor.a;
#endif
`

const basalt=`
float layer=.55*drift.r+.227*stria.g+.17*spots.g+.14*fines.a;
float slime=smoothstep(.527,.682,.47*drift.g+.218*stria.r+.354*spots.r+.084*fines.g);
float powder=sky*smoothstep(.45,.616,layer);
float ledge=smoothstep(.624,.719,.42*stria.r+.38*drift.r+.233*spots.g);
vec3 ore=mix(vec3(.146,.053,.021),vec3(.41,.26,.123),layer);
vec3 matrix=diffuseColor.rgb*(.18+.534*stria.r+1.17*spots.g+.47*fines.a);
matrix=mix(matrix,ore,slime*.9);
matrix=mix(matrix,vec3(.361,.413,.37),ledge*.71);
diffuseColor.rgb=mix(matrix,vec3(.51,.477,.391)*(.41+.91*fines.a),powder*.916);
roughnessFactor=clamp(.42+layer*.4+slime*.093+powder*.31,.4,.97);
vec3 facet=upNormal;
if(uCoast>0.) {
  float weathered=uCoast*(1.-smoothstep(6.,17.,length(offsetIce)))*(1.-.64*powder);
  vec3 pores=outcrop(site,facet,roughnessFactor,weathered);
  vec3 patina=clamp(.32+2.97*diffuseColor.rgb,.37,1.38);
  diffuseColor.rgb=mix(diffuseColor.rgb,pores*patina*1.86,weathered*.81);
}
normal=normalize(mat3(viewMatrix)*(facet+.59*ridges+.37*grit));
`

const bubble=`
vec3 incident=normalize(vViewPosition);
float grazing=pow(1.-max(0.,dot(normal,incident)),3.);
float fissure=smoothstep(.393,.86,drift.b)*(.42+.63*stria.g);
float channel=smoothstep(.326,.83,stria.b)*smoothstep(.3,.57,drift.g);
float grains=smoothstep(.571,.853,.33*spots.r+.47*fines.a+.23*spots.a);
float bubble=smoothstep(.723,.94,.69*spots.a+.31*stria.g);
float clear=smoothstep(.36,.67,drift.r*.59+spots.g*.28+fines.r*.21);
float stream=.416*drift.g+.35*stria.r+.237*spots.r+.073*fines.a;
float pocket=smoothstep(.41,.71,stream);
float fogged=clamp(.116+.56*pocket+.149*channel+.173*fissure+.72*grains+.21*grazing+.149*clear,.01,.98);
vec3 core=vec3(.012,.164,.187)*(.22+.72*drift.r);
vec3 diffuseIce=mix(core,diffuseColor.rgb,fogged);
diffuseColor.rgb=mix(diffuseIce,vec3(.816,.912,.903),fogged*fogged*.81);
diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.872,.924,.913),bubble*.8);
roughnessFactor=clamp(.078+.17*fogged+.067*spots.g,.087,.53);
metalnessFactor=0.;
normal=normalize(normal+mat3(viewMatrix)*(.36*ridges+(.103+.59*fogged)*grit));
`

// Close plates carry a broken white perimeter. Preserve the transmitted
// background through their faces, even where the rim is nearly opaque.
const film=`
float radius=length(vUv-.5);
float chipped=radius+.037*(fines.g-.5)+.063*(stria.r-.5);
float rim=smoothstep(.411,.495,chipped);
float faceIce=clamp(.093+.386*fogged+.11*grains+.56*rim+.28*grazing,.033,.947);
diffuseColor.a=faceIce;
diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.74,.861,.907),rim*.674);
roughnessFactor*=.69+.48*rim;
`

const scatter=`
float depthIce=max(0.,uSea.x-offsetIce.y);
float solar=uSea.y*exp(-.035*depthIce);
float throughIce=max(0.,dot(-incident,mat3(viewMatrix)*uSun));
vec3 skyRay=reflect(-incident,normal)*mat3(viewMatrix);
float windowIce=smoothstep(.62,.78,skyRay.y);
vec3 internal=vec3(.053,.341,.467)*(.22+.77*fogged)*(.44+.56*upNormal.y*upNormal.y);
outgoingLight+=solar*(internal*(.76+1.19*throughIce*throughIce)+
  vec3(.179,.453,.599)*windowIce*(.18+.61*grazing));
`

export function glacial(shader,kind) {
  const rock=kind==='m40'
  shader.fragmentShader=crystal+(rock?coastalRock:'')+shader.fragmentShader
  const coat=rock?basalt:bubble+(kind==='m42'?film:'')
  shader.fragmentShader=shader.fragmentShader
    .replace('#include <lights_physical_fragment>',strata+coat+'\n#include <lights_physical_fragment>')
    .replace('#include <opaque_fragment>',(rock?'outgoingLight*=air;':scatter+'outgoingLight*=.27+.73*air;')+
      '\n#include <opaque_fragment>')
}
