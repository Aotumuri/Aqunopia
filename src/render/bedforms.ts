import { lattice } from './advection.ts'
import { STEP } from '../world/ground.ts'

export const divisions=8
const spacing=STEP/divisions

// Wave fronts fork and cross on the upper shelf. Carry the phase in
// world space, including across a floating origin wrap. The smooth bed,
// photographic grain and displaced profile all use this same field.
export const ridges=`
${lattice}
uniform vec2 uTransport;

// The coarse substrate and its boundaries stay fixed. Only the mobile
// crests migrate, losing relief against hard ground and in deeper water.
vec2 bedDrift(vec2 p) {
  vec2 q=p-uEye.xz;
  float r=dot(q,q);
  if(r>=1156.) return vec2(0.);
  float heading=currentAt(0,q)*3.6;
  float speed=.2+.13*currentAt(1,q);
  vec2 d=vec2(cos(heading),sin(heading));
  return mat2(d,vec2(-d.y,d.x))*uTransport*speed*(1.-smoothstep(400.,1156.,r));
}

vec4 waveTrains(vec2 p) {
  vec2 drift=textureLod(uAtlas,p*cycles(.0367),2.).rg-.5;
  vec2 wake=textureLod(uAtlas,p*cycles(.2033),2.4).rg-.5;
  // Bend the trains together around shoals. A shorter set catches
  // the older crests in the lee, leaving gaps and half-length slips.
  float stream=p.x*wave(1.138)-p.y*wave(.619)+3.24*drift.y;
  float shear=1.843*sin(stream)+1.155*sin(p.x*wave(3.837)+p.y*wave(1.518)+3.83*drift.x);
  float bend=shear+8.37*drift.x+3.823*wake.x;
  vec2 shift=bedDrift(p);
  float phase=p.x*wave(2.971)+p.y*wave(18.56)+bend-dot(shift,vec2(2.971,18.56));
  float counter=phase+p.x*wave(-4.084)+p.y*wave(5.132)+6.214*drift.y+3.163*wake.y-.294*bend-dot(shift,vec2(-4.084,5.132));
  float flank=drift.y+.117*sin(stream)+.766*wake.y;
  float side=smoothstep(-.349,.357,flank);
  float flow=smoothstep(-.152,.164,-.631*drift.x+.451*drift.y-.723*wake.x+.147*sin(stream));
  float relief=.217+.782*flow;
  return vec4(phase,counter,side,relief);
}

float waveform(vec4 field) {
  float first=sin(field.x)-.146*cos(2.*field.x-.42);
  float other=sin(field.y)-.167*cos(2.*field.y-.45);
  return mix(first,other,field.z)*field.w;
}

float reliefWeight(float up,float exposure,float h) {
  return smoothstep(.736,.971,up)*(1.-smoothstep(.38,.89,exposure))
    *(1.-smoothstep(.217,.474,uZone.x))*(1.-smoothstep(21.,42.,h));
}
`

// Evaluate a grain on the same triangles that actually reach the
// screen. A point on the analytical wave alone can float over its
// chord or fall through the sloping face of a small crest.
export const bedHeight=`
float grainHeight(vec2 q) {
  return .013+.0118*waveform(waveTrains(q));
}
float crust(vec2 p) {
  vec2 f=fract(${1/spacing}.*p);
  vec2 corner=p-${spacing}*f;
  vec2 across=f.x>f.y?vec2(${spacing},0.):vec2(0.,${spacing});
  vec3 heights=vec3(grainHeight(corner),grainHeight(corner+across),grainHeight(corner+${spacing}));
  return dot(heights,vec3(1.-max(f.x,f.y),abs(f.x-f.y),min(f.x,f.y)));
}
`
