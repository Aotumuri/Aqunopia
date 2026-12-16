import { STEP } from '../world/ground.ts'

export const divisions=8
const spacing=STEP/divisions

// Wave fronts fork and cross on the upper shelf. Carry the phase in
// world space, including across a floating origin wrap. The smooth bed,
// photographic grain and displaced profile all use this same field.
export const ridges=`
vec3 waveTrains(vec2 p) {
  vec2 drift=textureLod(uAtlas,p*cycles(.0387),1.).rg-.5;
  vec2 wake=textureLod(uAtlas,p*cycles(.112),1.).rg-.5;
  float stream=p.x*wave(1.23)-p.y*wave(.628)+4.28*drift.y;
  float shear=.72*sin(stream)+.19*sin(p.x*wave(3.77)+p.y*wave(.713)+2.*drift.x);
  float phase=p.x*wave(5.18)+p.y*wave(20.31)+shear+5.16*drift.x+1.72*wake.x;
  float counter=p.x*wave(-4.363)+p.y*wave(25.53)+6.94*drift.y+1.44*wake.y;
  float side=smoothstep(-.137,.103,drift.y+.151*sin(stream)+.34*wake.x);
  return vec3(phase,counter,side);
}

float waveform(vec3 field) {
  float first=sin(field.x)-.174*cos(2.*field.x-.42);
  float other=sin(field.y)-.13*cos(2.*field.y-.45);
  return mix(first,other,field.z);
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
