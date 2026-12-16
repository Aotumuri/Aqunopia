import { lightAtDepth } from './projection.ts'
import { smooth } from '../core/math.ts'

// The daytime pass shares the quarter-size indirect light target. Keep
// moonlit and ice-covered scenes on their separate transmission paths.
export function beamWeight(depth:number,day:number,cold:number) {
  return smooth(.28,.74,day)*(1-smooth(34,58,depth))*(1-smooth(.05,.57,cold))
}

export const sunLimit=29

export const sunbeams=`
#include <packing>
uniform highp sampler2D uOccluders;
uniform mat4 uProjection;
uniform highp int uShade;
uniform float uShadeWeight,uSkylight;
uniform vec3 uSun;
uniform sampler2D uFocus;
${lightAtDepth}
uniform vec4 uZone;

// Scatter warm light close to the direction of the sun. The
// higher-angle return comes through a longer path in green water.
vec3 shaftTint(vec3 dir) {
  float toward=smoothstep(.702,.989,dot(dir,uSun));
  vec3 bank=mix(vec3(.641,1.151,1.294),vec3(1.321,1.176,.836),toward);
  return mix(vec3(.659,.89,1.),bank,uZone.w);
}

float litSegment(vec3 q) {
  if(uShade!=1) return 1.;
  vec3 edge=min(q,1.-q);
  float cover=smoothstep(.0,.093,min(edge.x,min(edge.y,edge.z)));
  float z=unpackRGBAToDepth(textureLod(uOccluders,q.xy,0.));
  return 1.-uShadeWeight*cover*smoothstep(.00028,.00162,q.z-z);
}

// Integrate up to the surface or the supplied distance. Retain the
// intermediate sums and follow the beam up to the moving irradiance
// field which lights the bed. Project the endpoints only, since the sun
// uses an orthographic shadow camera.
vec4 shaftsThroughWater(vec3 dir,float d) {
  float depth=uSea.x;
  float distance=min(min(${sunLimit}.,d),depth/max(.001,dir.y));
  vec2 incline=uSun.xz/uSun.y;
  vec2 origin=uEye.xz+incline*depth;
  vec2 speed=dir.xz-dir.y*incline;
  float interval=distance/28.;
  float radius=length(speed)*interval;
  float level=clamp(log2(max(1.,radius*24.)),3.74,4.63);
  vec3 shadow=uProjection[3].xyz;
  vec3 shadowRate=mat3(uProjection)*dir;
  vec2 drift=vec2(.00067,-.00052)*uFrame.x;
  vec2 cloud=origin*(71./4096.)+drift;
  vec2 travel=speed*(71./4096.);
  vec4 sums=vec4(0.);
  float through=0.;
  float decay=exp(-.057*interval);
  float transmit=sqrt(decay);
  for(int i=0;i<28;i++) {
    float s=(float(i)+.5)*interval;
    float sky=textureLod(uAtlas,cloud+travel*s,1.27).r;
    float lens=projectedLight((origin+speed*s)*(1./16.),level,depth-dir.y*s);
    float source=.248+.786*smoothstep(.431,.697,sky);
    // Narrow lanes of light under a broken floating cover.
    source*=mix(1.,.29+1.53*smoothstep(.496,.697,sky),uZone.w);
    float power=.139+2.24*smoothstep(.108,.213,lens);
    float visibility=litSegment(shadow+shadowRate*s);
    if(uZone.w>.001 && uShade==1) {
      // The distance between samples can exceed the width of a leaf.
      // Cover the incoming light segment with five shadow queries.
      // Spread the two symmetric pairs in the light plane as well.
      // A deeper receiver sees a broader shadow from a high frond.
      vec3 q=shadow+shadowRate*s;
      vec3 stride=shadowRate*(interval*.2);
      float h=depth-dir.y*s;
      float r=clamp(.000109*h,.00023,.00223);
      vec3 a=stride+vec3(.86,.507,0.)*r;
      vec3 b=2.*stride+vec3(.507,-.86,0.)*r;
      float hit=litSegment(q+a)+litSegment(q-a)+litSegment(q+b)+litSegment(q-b);
      visibility=mix(visibility,.25*hit,.8*smoothstep(.001,.28,uZone.w));
    }
    through+=visibility*source*power*transmit;
    if(i==3) sums.x=through;
    if(i==8) sums.y=through;
    if(i==16) sums.z=through;
    transmit*=decay;
  }
  float forward=max(.0,dot(dir,uSun));
  float phase=.036+.291*forward*forward+1.37*pow(forward,9.);
  // Side scatter from the upper water. Use the same time-dependent
  // caster tests and caustic focus as the directional component.
  float upper=smoothstep(-.28,.46,dir.y);
  phase+=uZone.w*(.046+.126*upper)*(1.-.491*forward);
  sums.w=through;
  float weight=.087*interval*uSkylight*exp(-.032*depth);
  vec4 value=sums*phase*weight*(1.+uZone.w*(.683-.306*smoothstep(.807,.986,forward)));
  return value/(1.+.91*value);
}
`
