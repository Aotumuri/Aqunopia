import { STEP } from '../world/ground.ts'

export const divisions=8
const spacing=STEP/divisions

// Wave fronts fork and cross on the upper shelf. Carry the phase in
// world space, including across a floating origin wrap. The smooth bed,
// photographic grain and displaced profile all use this same field.
export const ridges=`
vec4 waveTrains(vec2 p) {
  vec2 drift=textureLod(uAtlas,p*cycles(.0367),1.).rg-.5;
  vec2 wake=textureLod(uAtlas,p*cycles(.0981),1.).rg-.5;
  // A broad train across the channel. The lee of each bend loses
  // energy. A shorter train runs obliquely through the disrupted bed.
  float stream=p.x*wave(1.138)-p.y*wave(.619)+3.24*drift.y;
  float shear=1.162*sin(stream)+.451*sin(p.x*wave(3.42)+p.y*wave(.713)+2.71*drift.x);
  float phase=p.x*wave(4.721)+p.y*wave(19.63)+shear+6.18*drift.x+1.713*wake.x;
  float counter=p.x*wave(-6.713)+p.y*wave(24.08)+7.46*drift.y+1.682*wake.y-.718*shear;
  float flank=drift.y+.086*sin(stream)+.43*wake.y;
  float side=smoothstep(-.149,.118,flank);
  float flow=smoothstep(-.151,.149,-.72*drift.x+.373*drift.y-.581*wake.x+.13*sin(stream));
  float relief=(.227+.777*flow)*(.869+.13*smoothstep(0.,.16,abs(flank)));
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
