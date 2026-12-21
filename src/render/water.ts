import { lightAtDepth } from './projection.ts'
import { turbidity } from './turbidity.ts'
import { sunLimit } from './sunbeams.ts'
import { shelfTransfer } from './daylight.ts'
import { boundary } from './interface.ts'
import { lighting } from './lights.ts'

export const uniforms = `
precision highp float;
uniform vec3 uRight, uUp, uForward, uSun;
uniform vec2 uScale;
uniform vec3 uEye;
uniform vec4 uSea; // depth, daylight, amber, turbidity
uniform vec4 uFrame; // elapsed seconds, lamp, view distance, optical detail
uniform vec4 uZone; // cold, heat, forest, canopy
uniform sampler2D uAtlas;
uniform highp sampler2D uColumns;
uniform vec3 uColumnUV;
uniform sampler2D uFocus, uWaves;
uniform vec3 uPack;
uniform sampler2D uCover;
uniform vec3 uIncident;
uniform vec4 uMoon, uLunar;
uniform highp int uFocused;
uniform float uSkylight, uGain;
uniform vec3 uFlood,uEmitter,uAxis;
float illumination(vec3 p) {
  return smoothstep(uFlood.x,uFlood.y,dot(normalize(p-uEmitter),uAxis))*uFlood.z;
}
#define t uFrame.x
#define day uSea.y
#define depth uSea.x
float sat(float x){return clamp(x,0.,1.);}
// Match the 4096 m floating origin used for periodic surface detail.
float cycles(float f){return floor(f*4096.+.5)/4096.;}
vec2 cycles(vec2 f){return floor(f*4096.+.5)/4096.;}
float wave(float f){return cycles(f/6.2831853)*6.2831853;}
`

export const optics = `
${lightAtDepth}
float daylightPath(float metres,float rise) {
  // Fraction of the illuminated path up to the nearer of the surface
  // or the integration limit. Alpha resolves across sample coverage.
  return uSkylight>0.?clamp(max(metres/${sunLimit}.,rise/max(.001,uSea.x)),0.,1.):1.;
}

// Sample the exact geometry from above. uPack stores the eye in map UV
// and the inverse extent. Absent cover costs no texture lookup.
float opacityAt(vec2 p,float blur) {
  vec2 uv=uPack.xy+p*uPack.z;
  float rim=max(abs(uv.x-.5),abs(uv.y-.5));
  return (1.-smoothstep(.426,.499,rim))*textureLod(uCover,uv,blur).r;
}

float blocked(vec3 pos,float h) {
  if(uPack.z<=0. || h>94.) return 0.;
  vec3 source=mix(uSun,uLunar.xyz,uMoon.w);
  vec2 hit=pos.xz+source.xz*(h/max(.2,source.y));
  return opacityAt(hit,clamp(h*.068,.32,4.5))*(1.-smoothstep(59.,94.,h));
}

vec3 extinction(float dim,float concentration) {
  float density=mix(.023+.022*uSea.w,.0085+.011*uSea.w,dim);
  vec3 clear=vec3(1.46,.83,.72)*density;
  return mix(clear,vec3(.16,.102,.091),concentration);
}

vec3 seaHue(vec3 dir,float column);
${turbidity}
${shelfTransfer}

vec3 seaHue(vec3 dir) { return seaHue(dir,uZone.w); }

vec3 seaHue(vec3 dir,float column) {
  float above = sat(dir.y*.88+.46);
  float clear = exp(-depth*.009);
  vec3 shallow = mix(vec3(.006,.108,.282),vec3(.026,.75,.81),pow(above,1.25));
  vec3 blue = mix(vec3(.008,.035,.108),vec3(.016,.32,.59),above);
  vec3 tone = mix(blue,shallow,exp(-depth*.032));
  float cap=smoothstep(-.53,.264,dir.y);
  float clearPath=exp(-.042*depth);
  vec3 deepBlue=mix(vec3(.006,.061,.102),vec3(.041,.265,.396),above);
  vec3 lagoon=mix(deepBlue,vec3(.058,.456,.604)*(.87+.16*above),clearPath*cap);
  float intoSun=max(.0,dot(dir,uSun));
  float fromSky=clearPath*smoothstep(.19,.93,dir.y);
  lagoon+=vec3(.038,.142,.116)*clearPath*cap*intoSun*intoSun;
  lagoon+=vec3(.361,.271,.327)*fromSky*pow(intoSun,5.);
  tone=mix(tone,lagoon,clearDayAt(column));
  tone=mix(tone,tone*vec3(1.65,1.06,.68),uZone.z*.88);
  vec3 green=mix(vec3(.017,.106,.16),vec3(.043,.572,.655),above*above);
  green*=.433+.567*exp(-depth*.031);
  tone=mix(tone,green,column);
  tone = mix(tone, vec3(.24,.64,.76)*(.29+above*.65),uZone.x*.63);
  tone = mix(tone, vec3(.13,.18,.25)*(.58+above*.44),uZone.y*.74);
  float mu = max(dot(dir,uSun),0.);
  vec3 scatter = vec3(.123,.267,.241) * pow(mu,5.) + vec3(.72,.66,.45)*pow(mu,52.);
  scatter*=(1.-uMoon.w)*(1.-.69*clearDayAt(column));
  scatter*=mix(vec3(1.),vec3(1.02,.925,.779),column);
  vec3 gold = mix(vec3(1.),vec3(1.48,.87,.65),uSea.z);
  vec3 moon = vec3(.052,.099,.205)*pow(above,2.)*(1.-day)*exp(-depth*.041);
  if(uLunar.w>.001) {
    float alignment=max(0.,dot(dir,uLunar.xyz));
    moon+=uLunar.w*vec3(.064,.192,.253)*(.43*above+pow(alignment,11.)+.84*pow(alignment,92.));
  }
  // The last scattering from overhead vanishes more slowly than a
  // resolved image of the sky. Keep the lower hemisphere genuinely dark.
  float dim = smoothstep(37.,133.,depth);
  vec3 residual = mix(vec3(.003,.01,.023),vec3(.011,.048,.088)*(.56+.97*above),dim);
  float twilight=smoothstep(26.,91.,depth)*exp(-depth*.008);
  residual+=vec3(.003,.071,.131)*twilight*(.18+1.57*above*above);
  vec3 water=residual+moon+(tone+scatter*exp(-depth*.024))*gold
     *(.04+.96*clear)*(.082+.918*day);
  if(uPack.z>0.) {
    float cover=opacityAt(vec2(0.),6.)*(1.-smoothstep(31.,73.,depth));
    water*=1.-cover*vec3(.84,.604,.36);
  }
  return water;
}

// Integrate low frequency stripes in two planes perpendicular to the sun.
// Directional foreshortening broadens their feet without screen-space billboards.
vec3 shafts(vec3 dir, float d) {
  float k = mix(day,.21,uMoon.w)*exp(-.039*depth)*(1.-uSkylight);
  if (k<.008 || uFrame.w<.5) return vec3(0.);
  vec3 source=normalize(mix(uSun,uLunar.xyz,uMoon.w));
  vec3 side = normalize(cross(source,vec3(0.,1.,0.)) + vec3(.00001,0.,.0));
  vec3 up = cross(side,source);
  vec2 p = vec2(dot(dir,side),dot(dir,up));
  vec2 uv = p/(.28 + abs(p.y));
  vec2 drift = uEye.xz*cycles(.009) + vec2(t*.003,-t*.002);
  vec2 bands = texture(uAtlas,uv*vec2(.84,.058)+drift).rg;
  float fine = texture(uAtlas,uv*vec2(2.27,.11)-drift*.65).g;
  float streak = smoothstep(.39,.78,bands.x*.65+bands.y*.16+fine*.19);
  float layers = smoothstep(.46,.85,fine*.73+bands.y*.27);
  // Integrate the camera ray in the same surface coordinates as the
  // sun pattern on the bed. Use filtered flux, so narrow hot spots do
  // not turn into screen-aligned lines when the observer moves.
  float flux=0.;
  if(uFocused>0 && uMoon.w<.99) {
    vec2 origin=(uEye.xz+uSun.xz*(depth/uSun.y))*(1./16.);
    vec2 stepUV=(dir.xz-uSun.xz*(dir.y/uSun.y))*(min(d,19.)/48.);
    for(int i=0;i<3;i++) {
      float stepIndex=float(i)+.57;
      float h=depth-dir.y*min(d,19.)*(stepIndex/3.);
      float f=projectedLight(origin+stepUV*stepIndex,3.67,h);
      flux+=max(.0,f-.127);
    }
    flux=(1.-uMoon.w)*min(.168,flux*1.34)*(1.-smoothstep(26.,54.,depth));
  }
  if(uPack.z>0.) {
    vec2 origin=uSea.x*source.xz/max(.19,source.y);
    vec2 stride=(dir.xz-source.xz*(dir.y/max(.19,source.y)))*min(d,29.)*.25;
    float shade=0.;
    for(int i=0;i<4;i++) shade+=opacityAt(origin+stride*(float(i)+.5),1.84);
    float cut=clamp(shade*.25,0.,1.);
    k*=1.-.973*cut;
    flux+=(.062+.074*streak)*(1.-cut)*smoothstep(.02,.41,uZone.x);
  }
  float around = mix(.19,.026,uMoon.w) + .81*pow(max(dot(dir,source),0.),2.);
  float openSea=clearDay();
  streak*=1.-.87*openSea;
  layers*=1.-.941*openSea;
  flux*=1.-.757*openSea;
  float fade = (1.-exp(-d*.13))*smoothstep(-.85,.32,dir.y);
  return mix(mix(vec3(.63,.94,1.),vec3(1.141,1.34,1.18),uZone.w),vec3(.18,.72,1.),uMoon.w) * (.37*streak+.12*layers+.015*fine+flux) * k*around*fade;
}

vec3 lampHaze(vec3 dir, float d) {
  if(uFrame.y<=0.) return vec3(0.);
  return beamReturn(dir,d,illumination(dir*min(3.73,.54*d)));
}

vec3 grade(vec3 c,vec3 dir) {
  c = max(c,vec3(0.));
  // Partial adaptation in the upper water column. Preserve existing
  // highlights, lamp visibility and the darkness beyond the lit zone.
  if(uLunar.w>.001) {
    float cone=smoothstep(.81,.99,dot(dir,uForward));
    float gain=uLunar.w*(1.-.49*uFrame.y*cone*cone);
    float signal=dot(c,vec3(.213,.715,.072));
    c=mix(c,vec3(signal),.31*gain);
    c*=1.+gain*vec3(.44,1.042,1.26)/(1.+3.4*signal);
  }
  // At depth the dark-adapted eye favours short wavelengths.
  // Roll sensitivity off for lit signs, the torch and their reflections.
  // Black stays black. Avoid automatic gains driven by the moving image.
  float response=dot(c,vec3(.213,.715,.072));
  float sensitivity=uGain/(1.+41.*response*response);
  c=mix(c,vec3(response),.163*sensitivity);
  c*=1.+sensitivity*vec3(.612,.962,.878);
  c *= 1.08;
  vec3 excess = max(vec3(0.),c-.67);
  return min(c,vec3(.67)) + .33*excess/(.33+excess);
}
`

export const backgroundVS = `#version 300 es
precision highp float;
out vec2 uv;
void main(){
  uv = vec2(gl_VertexID==1 ? 3.:-1., gl_VertexID==2 ? 3.:-1.);
  gl_Position = vec4(uv,1.,1.);
}`

export const backgroundFS = `#version 300 es
${uniforms}
${optics}
${lighting}
in vec2 uv;
out vec4 pixel;

${boundary}
void main(){
  vec3 dir = normalize(uForward + uRight*uv.x*uScale.x + uUp*uv.y*uScale.y);
  float surf = depth/max(.0001,dir.y);
  float distanceToWater = min(surf,uFrame.z*1.35);
  vec2 column=concentrationAlong(dir,distanceToWater);
  vec3 col=suspended(canopyVeil(dir,distanceToWater,column.y),deepLayers(dir,distanceToWater));
  if (dir.y > .005 && surf < uFrame.z*1.45) {
    col = waterline(dir,surf,col,column.x);
  }
  if(uCount>0 && depth>40.) col += scatterLights(dir,distanceToWater);
  col += shafts(dir,distanceToWater) + lampHaze(dir,distanceToWater);
  pixel = vec4(grade(col,dir),1.);
}`
