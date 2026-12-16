// One small material per active actor. Textures, program, rig weights
// and geometry remain shared. The library can reuse this slot for an
// entirely different animal on the next frame.
export function markings(root) {
  let local
  root.traverse(m=>{
    if(!m.isMesh || m.material.name!=='m78') return
    const source=m.material
    local=m.material=source.clone()
    local.onBeforeRender=source.onBeforeRender
    local.onBeforeCompile=source.onBeforeCompile
    local.customProgramCacheKey=source.customProgramCacheKey
    local.mark={value:0}
  })
  return {
    set(value=0) {if(local) local.mark.value=value},
    dispose(){local?.dispose()},
  }
}

// Each group of marks has an irregular outline and a separate centre.
// Blur the small satellites first. Keep coordinates independent of frame,
// muscle motion, level of detail and order of arrival.
const fields=`
uniform float uMark;
float deposit(vec2 p,float phase,float size,float blur) {
  vec2 cell=floor(p);
  vec3 history=fract((cell.xyy+phase)*vec3(.1471,.1051,.1337));
  history+=dot(history,history.yxz+31.32);
  vec3 salt=fract((history.xxy+history.yzz)*history.zyx);
  vec2 d=fract(p)-.5-.39*(salt.xy-.5);
  d.y+=.53*(salt.r-.5)*d.x;
  float r=length(d*vec2(.784+.45*salt.y,.844+.414*salt.r));
  float radius=size*(.38+.612*salt.b);
  return (1.-smoothstep(.67*radius-blur,radius+blur,r))*smoothstep(.286,.539,salt.b);
}
`

const grain=`
vec2 coat=vMapUv*2.-vec2(1.,0.);
vec2 plane=vec2(coat.x,1.-abs(coat.y-1.));
vec4 pores=texture(uAtlas,plane*4.659);
vec4 ridges=texture(uAtlas,plane*19.31+.031*pores.rg);
float fines=(pores.r-.5)*.381+(ridges.a-.5)*.617;
float scaleFade=1.-smoothstep(.0013,.0091,length(fwidth(plane)));
roughnessFactor=clamp(roughnessFactor*(.862+.911*fines*scaleFade),.316,.79);
vec3 flecks=texture(uAtlas,plane*32.17+.059*pores.ar).rga-.5;
normal=normalize(normal+mat3(viewMatrix)*flecks*(.243*scaleFade));
diffuseColor.rgb*=1.+(.402*fines+.297*flecks.b)*scaleFade;

vec2 p=coat*vec2(19.84,14.94)+vec2(1.91,.92)*uMark;
p.y+=.73*sin(9.31*coat.x+uMark);
p.x+=.27*sin(17.81*coat.y+.85*uMark);
float blur=.383*length(fwidth(p));
float shown=1.-smoothstep(.143,.59,blur);
float a=abs(coat.x);
float back=coat.y-.196*a+.037*sin(coat.x*6.+uMark);
float body=1.-smoothstep(.076,.199,abs(.634-back));
body*=1.-smoothstep(.34,.628,a);
float center=1.-smoothstep(.023,.064,a);
float zone=max(body,center*smoothstep(.201,.329,coat.y))*(1.-smoothstep(.761,.839,coat.y));
if(shown*zone>0.) {
  p+=.143*(pores.rg-.5)+.056*(ridges.rb-.5);
  float mainMark=deposit(p,uMark,.283,blur);
  float spray=deposit(p*1.633,uMark+7.247,.149,blur*1.633);
  float patches=max(mainMark,spray*.84);
  diffuseColor.rgb*=mix(vec3(1.),vec3(.012,.023,.039),zone*shown*patches);
}
`

export function underwing(shader,material) {
  shader.uniforms.uMark=material.mark??{value:0}
  shader.fragmentShader=fields+shader.fragmentShader
    .replace('#include <lights_physical_fragment>',grain+'\n#include <lights_physical_fragment>')
    .replace('#include <opaque_fragment>',`
#ifdef USE_COLOR_ALPHA
outgoingLight*=vColor.a;
#endif
#include <opaque_fragment>`)
}
