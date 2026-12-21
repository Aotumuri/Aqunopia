import { entrained } from './windrow.ts'
import { lightAtDepth } from './projection.ts'
import { smooth } from '../core/math.ts'

// The daytime pass shares the quarter-size indirect light target. Keep
// moonlit and ice-covered scenes on their separate transmission paths.
export function beamWeight(depth:number,day:number,cold:number) {
  return smooth(.28,.74,day)*(1-smooth(55,83,depth))*(1-smooth(.05,.57,cold))
}

export const sunLimit=29

export const sunbeams=`
#include <packing>
uniform highp sampler2D uOccluders;
uniform mat4 uProjection;
uniform float uShadeWeight,uSkylight;
uniform vec3 uSun;
uniform sampler2D uFocus;
${lightAtDepth}
uniform vec4 uZone;
${entrained}

// Scatter warm light close to the direction of the sun. The
// higher-angle return comes through a longer path in green water.
vec3 shaftTint(vec3 dir) {
  float toward=smoothstep(.702,.989,dot(dir,uSun));
  vec3 bank=mix(vec3(.641,1.151,1.294),vec3(1.321,1.176,.836),toward);
  float lower=smoothstep(21.,63.,uSea.x);
  vec3 water=mix(vec3(.659,.89,1.),vec3(.354,.817,1.028),lower);
  vec3 sun=mix(vec3(.583,.965,1.104),vec3(1.239,1.115,1.12),toward);
  float open=exposure();
  water=mix(water,sun,open*(1.-smoothstep(16.,34.,uSea.x)));
  return mix(water,bank,uZone.w);
}

float litSegment(vec3 q) {
  if(uShadeWeight<=0.) return 1.;
  vec3 edge=min(q,1.-q);
  float cover=smoothstep(.0,.093,min(edge.x,min(edge.y,edge.z)));
  float z=unpackRGBAToDepth(textureLod(uOccluders,q.xy,0.));
  return 1.-uShadeWeight*cover*smoothstep(.00028,.00162,q.z-z);
}

// One interval can cross an entire leaf or a brace. Spread the
// symmetric pairs in the light plane and along the same camera ray.
float beamTransmission(vec3 q,vec3 stride,float h,float penumbra) {
  float centre=litSegment(q);
  if(penumbra<=.001 || uShadeWeight<=0.) return centre;
  float r=clamp(.000109*h,.00023,.00223);
  vec3 a=stride+vec3(.86,.507,0.)*r;
  vec3 b=2.*stride+vec3(.507,-.86,0.)*r;
  float hit=litSegment(q+a)+litSegment(q-a)+litSegment(q+b)+litSegment(q-b);
  return mix(centre,.25*hit,.8*smoothstep(.001,.28,penumbra));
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
  // Individual crests blur out before we leave the simulated wave
  // field. Keep a diffuse source for the remaining sunlit water.
  float diffuse=smoothstep(24.,47.,depth);
  float penumbra=max(uZone.w,.29*smoothstep(26.,37.,depth));
  float interval=distance/28.;
  float radius=length(speed)*interval;
  float level=clamp(log2(max(1.,radius*24.)),3.74,4.63);
  vec3 shadow=uProjection[3].xyz;
  vec3 shadowRate=mat3(uProjection)*dir;
  vec2 drift=vec2(.00067,-.00052)*uWeather.w;
  vec2 cloud=origin*(71./4096.)+drift;
  vec2 travel=speed*(71./4096.);
  vec4 sums=vec4(0.);
  float through=0.;
  float openWater=exposure();
  // Near the solar direction the footprint moves a shorter way
  // on the receiver. Resolve the narrow foci there, then broaden
  // across the sun to avoid isolated steps in the water column.
  float channel=openWater*(1.-smoothstep(15.,33.,depth));
  float forward=max(.0,dot(dir,uSun));
  level-=(.329+.578*smoothstep(.639,.961,forward))*channel;
  // Near the refracted sun the same crease illuminates a long stretch
  // of water. Keep its finer structure where successive taps overlap.
  float stand=smoothstep(.064,.726,uZone.w)*(1.-diffuse);
  float overlap=1.-smoothstep(.071,.84,radius);
  level-=stand*(.208+.906*overlap);
  // Accumulate the two kinds of return separately to the same
  // four intersections. Foam and focused sun have different lobes.
  float aerated=openWater*(.36+.64*exp(-.284*depth))*(1.-smoothstep(12.,21.,depth));
  float bubbles=0.;
  vec4 mist=vec4(0.);
  // Greater irradiance closer to the moving interface.
  float decay=exp((-.057+.021*dir.y*diffuse)*interval);
  float transmit=sqrt(decay);
  for(int i=0;i<28;i++) {
    float s=(float(i)+.5)*interval;
    vec2 gaps=textureLod(uAtlas,cloud+travel*s,1.27+2.06*diffuse).rg;
    float sky=gaps.x;
    float source=.248+.786*smoothstep(.431,.697,sky);
    // Narrow lanes of light under a broken floating cover.
    float openings=.29+1.53*smoothstep(.496,.697,sky);
    // Filter the broad openings through a second scale of leaf cover.
    float small=smoothstep(.321,.672,gaps.y);
    openings=mix(openings,.327+1.23*small*smoothstep(.347,.654,sky),stand);
    source*=mix(1.,openings,uZone.w);
    float power=1.;
    if(diffuse<1.) {
      float lens=projectedLight((origin+speed*s)*(1./16.),level,depth-dir.y*s);
      power=mix(.139+2.24*smoothstep(.108,.213,lens),1.,diffuse);
      power=mix(power,.106+3.61*smoothstep(.132,.222,lens),channel);
    }
    float visibility=beamTransmission(shadow+shadowRate*s,shadowRate*(interval*.2),depth-dir.y*s,penumbra);
    float cloudBreak=.39+1.01*smoothstep(.439,.607,sky);
    through+=visibility*mix(source,cloudBreak,diffuse)*power*transmit;
    float h=depth-dir.y*s;
    // A grazing ray can travel the full integration length in
    // aerated water. Let those distant returns die out before
    // the last sample or a bright line follows the horizon.
    if(aerated>0. && h<3.2 && s-depth<21.) {
      vec2 pos=uEye.xz+dir.xz*s;
      float density=aeration(pos,h).x;
      float fade=1.-smoothstep(3.,21.,s-depth);
      bubbles+=fade*density*visibility*(.59+.49*source)*(.881+.146*power)*transmit;
    }
    if(i==3) { sums.x=through; mist.x=bubbles; }
    if(i==8) { sums.y=through; mist.y=bubbles; }
    if(i==16) { sums.z=through; mist.z=bubbles; }
    transmit*=decay;
  }
  float phase=.036+.291*forward*forward+1.37*pow(forward,9.);
  // Side scatter from the upper water. Use the same time-dependent
  // caster tests and caustic focus as the directional component.
  float upper=smoothstep(-.28,.46,dir.y);
  phase+=uZone.w*(.046+.126*upper)*(1.-.491*forward);
  phase+=channel*(.016+.135*upper+1.256*pow(forward,7.));
  float side=1.-smoothstep(.32,1.,forward);
  phase+=diffuse*(.119+.081*upper)*side;
  sums.w=through;
  float weight=.087*interval*uSkylight;
  // The incoming beam has already lost most red light at these depths.
  // Use a slower diffuse attenuation for the remaining water window.
  weight*=exp(-.032*depth+.013*max(0.,depth-22.));
  vec4 value=sums*phase*weight*(1.+uZone.w*(.683-.306*smoothstep(.807,.986,forward)));
  mist.w=bubbles;
  value+=mist*interval*(.376+1.057*forward*forward)*aerated*uSkylight;
  vec4 returnLight=value/(1.+.91*value);
  // Preserve small differences between darkness and a thin illuminated
  // column. Use a finite derivative at the edge of a complete shadow.
  vec4 low=.696*(sqrt(value+.0001)-.01);
  return mix(returnLight,low/(1.+(.87+3.57*side)*low),smoothstep(39.,64.,depth));
}
`
