// The live shelf and the older framework settle into the same sand.
// Project to all three world planes so undercuts retain the shell relief.
const rock=`
uniform float uSediment;
uniform sampler2D uSedimentColor, uSedimentRelief;
vec4 pores(sampler2D patches,vec3 site,vec3 w) {
  return texture(patches,site.zy)*w.x+texture(patches,site.xz)*w.y+texture(patches,site.xy)*w.z;
}
`

const grow=`
vec3 rel=-vViewPosition*mat3(viewMatrix);
vec3 place=uEye+rel;
vec3 up=normal*mat3(viewMatrix);
// A smooth normal can point across a large triangle. Reject planes
// whose projected area vanishes even where the normal still faces us.
vec3 dx=dFdx(rel),dy=dFdy(rel);
vec3 face=abs(normalize(cross(dx,dy)));
vec3 w=(up*up+.058)*smoothstep(vec3(.061),vec3(.585),face);
w*=w;
w/=max(.001,dot(w,vec3(1.)));
vec4 ground=pores(uAtlas,place*cycles(.741),w);
vec4 rind=pores(uAtlas,place*cycles(2.176)+.077*ground.rgr,w);
vec4 shard=pores(uAtlas,place*cycles(6.547)+.039*rind.grg,w);
vec4 grit=pores(uAtlas,place*cycles(12.73)+.026*shard.ggr,w);
float mouth=1.-smoothstep(.26,.422,.276*rind.r+.366*shard.g+.231*grit.r+.127*grit.a);
float chalk=smoothstep(.572,.781,.52*shard.r+.25*grit.g+.23*rind.a);
float reach=.311*ground.g+.397*rind.r+.19*shard.g+.102*grit.r;
float coat=smoothstep(.488,.543,reach);
float newRim=coat*(1.-smoothstep(.533,.558,reach));
float lee=smoothstep(.29,.641,.434*ground.r+.325*rind.g+.148*grit.r+.091*up.y);
float sand=lee*smoothstep(.41,.91,up.y);
vec3 flush=mix(vec3(.687,.191,.284),vec3(1.892,.687,.992),rind.g+.259*shard.r);
vec3 stone=mix(vec3(.457,.559,.377),vec3(.878,.896,.739),lee);
stone=mix(stone,flush,coat);
stone=mix(stone,vec3(1.268,1.086,.947),newRim*.799+.319*chalk);
stone=mix(stone,vec3(1.213,1.194,1.143),.367*sand);
float pale=.137+.519*rind.g+.362*shard.r+.349*shard.a+.179*grit.a;
diffuseColor.rgb*=stone*.377*pale*(1.-.746*mouth);
roughnessFactor=mix(.861,.518,coat)+.063*(grit.r-.5);
float bump=.014*rind.g+.0062*shard.r+.00147*grit.g+.00047*grit.a
  -.00487*mouth+.00193*coat+.00123*newRim+.00142*chalk;
vec3 s=cross(dy,up),tangentU=cross(up,dx);
float area=dot(dx,s);
vec3 slope=(s*dFdx(bump)+tangentU*dFdy(bump))*(sign(area)/max(.00000007,abs(area)));
slope*=min(1.,1.16*inversesqrt(.0001+dot(slope,slope)));
if(uSediment>0.) {
  vec3 st=place*cycles(1.36);
  vec2 a=vec2(st.z,-st.y),b=st.xz,c=vec2(st.x,-st.y);
  vec3 grain=w.x*texture(uSedimentColor,a).rgb+w.y*texture(uSedimentColor,b).rgb+w.z*texture(uSedimentColor,c).rgb;
  vec3 left=texture(uSedimentRelief,a).rgb,top=texture(uSedimentRelief,b).rgb;
  vec3 front=texture(uSedimentRelief,c).rgb;
  vec2 yz=left.rg*2.-1.,xz=top.rg*2.-1.,xy=front.rg*2.-1.;
  vec3 ridges=w.x*vec3(0.,yz.y,yz.x)+w.y*vec3(xz.x,0.,-xz.y)+w.z*vec3(xy,0.);
  slope-=uSediment*(ridges-up*dot(up,ridges))*1.937;
  diffuseColor.rgb*=mix(vec3(1.),vec3(.141)+1.748*grain*vec3(.93,1.053,1.281),.934*uSediment);
  roughnessFactor=mix(roughnessFactor,dot(w,vec3(left.b,top.b,front.b)),uSediment*.325);
}
normal=normalize(normal-mat3(viewMatrix)*slope);
#include <lights_physical_fragment>
`

export function limestone(shader) {
  shader.fragmentShader=shader.fragmentShader.replace('void main() {',rock+'void main() {')
    .replace('#include <lights_physical_fragment>',grow)
}
