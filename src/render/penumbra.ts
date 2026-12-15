import type { Vec } from '../core/math.ts'

// The inspection light is the only spot with this falloff. Three can
// reorder the array each frame as other casters come into range.
export const exponent=1.53
export const nearPlane=.091
export const range=44
export const shadeLimit=14
export const bias=-.000054
export const normalOffset=.0022
const radius=.032
const depthScale=radius*.5*(1/nearPlane-1/range)

// Test a sphere against the cone and the last receiver plane. Use
// camera-relative coordinates even where a fixed fixture is active.
export function inCone(x:number,y:number,z:number,r:number,source:Vec,axis:Vec,cos:number) {
  x-=source.x
  y-=source.y
  z-=source.z
  const d=x*axis.x+y*axis.y+z*axis.z
  if(d < -r || d>shadeLimit+r) return false
  const span=d*Math.sqrt(1-cos*cos)+r
  return (x*x+y*y+z*z-d*d)*cos*cos<=span*span
}

// Compare the same packed shadow depth on procedural and PBR receivers.
// For a perspective source, depth separation is proportional to the
// inverse distance difference across the blocker and receiver.
export const spotVisibility=`
vec2 occludingSample(highp sampler2D field,vec2 uv,float z) {
  float delta=z-unpackRGBAToDepth(texture(field,uv));
  return vec2(step(.0,delta),max(0.,delta));
}

vec2 gatherShade(highp sampler2D field,vec2 texel,vec2 uv,float z) {
  vec2 q=uv/texel-.5;
  vec2 a=(floor(q)+.5)*texel;
  vec2 b=a+texel;
  vec2 f=fract(q);
  vec2 low=mix(occludingSample(field,a,z),occludingSample(field,vec2(b.x,a.y),z),f.x);
  vec2 high=mix(occludingSample(field,vec2(a.x,b.y),z),occludingSample(field,b,z),f.x);
  return mix(low,high,f.y);
}

float poolShadow(highp sampler2D field,vec2 texel,vec4 clip,float bias,float cone) {
  if(clip.w<=.001 || clip.w>=${shadeLimit}.) return 1.;
  vec3 q=clip.xyz/clip.w;
  q.z+=bias;
  if(q.z<=0. || q.z>=1. || any(greaterThan(abs(q.xy-.5),vec2(.5)))) return 1.;
  vec2 core=gatherShade(field,texel,q.xy,q.z);
  vec2 x=texel*vec2(2.81,.87);
  vec2 y=vec2(-x.y,x.x);
  vec2 ring=occludingSample(field,q.xy+x,q.z)+occludingSample(field,q.xy-x,q.z)
    +occludingSample(field,q.xy+y,q.z)+occludingSample(field,q.xy-y,q.z);
  vec2 blockers=ring+core*2.;
  if(blockers.x<.0001) return 1.;
  float gap=blockers.y/max(.1,blockers.x);
  float width=gap*${depthScale}*cone*inversesqrt(max(.001,1.-cone*cone));
  float radius=clamp(width,.69*texel.x,4.36*texel.x);
  vec2 a=radius*vec2(.583,.248);
  vec2 b=vec2(-a.y,a.x);
  float broad=gatherShade(field,texel,q.xy+a,q.z).x+gatherShade(field,texel,q.xy-a,q.z).x
    +gatherShade(field,texel,q.xy+b,q.z).x+gatherShade(field,texel,q.xy-b,q.z).x;
  float shade=.181*core.x+.191*broad+.01375*ring.x;
  return 1.-.844*shade*(1.-smoothstep(8.,${shadeLimit}.,clip.w));
}
`
