import { distance, length, smooth, sub, type Color, type Vec } from '../core/math.ts'

export interface Light {
  p: Vec
  color: Color
  reach: number
  // Aim alone orients the local shadow within a broad pool. A measured
  // half angle defines a projector even when its shadow is out of range.
  aim?: Vec
  halfAngle?: number
  // Brief beams can keep their cone without taking the shared shadow map.
  castShadow?: boolean
  indirect?: boolean
}
// Spot light cone from axis to rim, in radians. The same key is reused
// for the camera-selected fill between fixed sources.
export const defaultHalfAngle=1.29
export const falloff=1.78
export const penumbra=.63
export const reachScale=1.26
export const peakIntensity=(range:number)=>Math.min(480,.74*range**1.67)
const limit=6

// Fade through the seventh influence at the edge of the active set. A
// camera moving through a dense field never swaps two strong lights abruptly.
export function collect(lights: Light[],eye: Vec) {
  const ranked=lights.filter(source=>!source.indirect).map(source=>{
    // The apparent contribution scales with peak radiance and angular
    // area. The finite core prevents a fading source right at the eye
    // from displacing a much brighter pool. Keep the rank independent of yaw.
    const peak=Math.max(...source.color,.00001)
    const gap=distance(eye,source.p)/(source.reach+12)
    return {source,weight:(gap+.16)/Math.sqrt(peak)-.16}
  }).filter(item=>item.weight<3.6)
    .sort((a,b)=>a.weight-b.weight)
  const cutoff=ranked[limit]?.weight??3.6
  return ranked.slice(0,limit).map(({source,weight})=>({
    point:sub(source.p,eye),color:source.color,
    target:source.aim && sub(source.aim,eye),halfAngle:source.halfAngle,castShadow:source.castShadow,
    invRadius:1/source.reach,fade:Math.min(1,(cutoff-weight)*3.8),
  }))
}

// Encode the soft edge as an affine transform of the cone cosine.
// One 4D dot in the receiver then gives 0 at the outer edge and 1
// on the inner rim, independent of which source owns the depth map.
export function cone(light:ReturnType<typeof collect>[number]) {
  if(!light.target || light.halfAngle===undefined) return
  const v=sub(light.target,light.point)
  const d=length(v),angle=light.halfAngle
  if(d<.0001 || !(angle>0 && angle<Math.PI/2)) return
  const rim=Math.cos(angle)
  const width=Math.cos(angle*(1-penumbra))-rim
  if(width<=Number.EPSILON) return
  const scale=-1/(width*d)
  return [v.x*scale,v.y*scale,v.z*scale,-rim/width]
}

// Fade the camera-selected fill before a fixed beam takes over. The
// distance field is independent of illumination rank and aim ties.
export function localWeight(sources: Light[],eye: Vec,shadows=true) {
  let nearest=Infinity
  for(const s of sources) if(s.aim && s.castShadow!==false && !s.indirect && (shadows || s.halfAngle!==undefined))
    nearest=Math.min(nearest,distance(eye,s.p))
  return smooth(18,30,nearest)
}

// Let a nearby pool reduce sensitivity before it fills the view.
// Evaluate all steady sources so turning and the six-light rank cutoff
// cannot change the response. Bounced light belongs to its parent.
export function darkGain(depth:number,moon:number,lamp:boolean,sources:readonly Light[],eye:Vec) {
  // The twilight layer benefits most. Below it, retain near-black
  // water between isolated local pools.
  const falloff=1-.529*smooth(168,430,depth)
  const available=smooth(16,69,depth)*(.671+.329*moon)*(lamp?.264:1)*falloff
  if(!available) return 0
  let fill=0
  for(const source of sources) {
    if(source.indirect) continue
    const d=distance(eye,source.p)/(source.reach+4)
    if(d>=2.3) continue
    const [r,g,b]=source.color
    const weight=1-smooth(.27,2.3,d)
    fill+=(.213*r+.715*g+.072*b)*weight*weight
  }
  return available/(1+2.91*fill)
}

// A fixed local source can borrow the shadow map at close range.
// Cross-fade through its cheaper response before a change of source.
export function fixture(points: ReturnType<typeof collect>) {
  let best=Infinity,next=Infinity,index=-1
  for(const [i,p] of points.entries()) {
    if(!p.target || p.castShadow===false || p.fade===0) continue
    const d=length(p.point)
    if(d<best) {
      next=best
      best=d
      index=i
    } else next=Math.min(next,d)
  }
  if(index<0 || best>=18) return
  const {target,halfAngle}=points[index]
  // At 4.65 m/s between facing emitters, the gap changes twice as
  // fast as the eye moves. Give a narrow shadow about half a second.
  const handoff=halfAngle===undefined?1.9:4.73
  const fade=Math.min(1,(18-best)/5,(next-best)/handoff)
  if(fade<=0) return
  return {index,fade:fade*fade*(3-2*fade),target:target!,halfAngle}
}

export const lighting = `
uniform highp int uCount, uFixture;
uniform float uFixtureWeight;
uniform vec4 uLights[6];
uniform vec3 uColors[6];

// Approximate the integral of scattered light on a finite line of sight.
// The projected chord is clipped at the first surface, including the eye.
vec3 scatterLights(vec3 dir, float endDist) {
  vec3 fog = vec3(0.);
  for(int i=0;i<uCount;i++) {
    vec4 l = uLights[i];
    float along = dot(l.xyz,dir);
    vec3 side = (l.xyz-along*dir)*l.w;
    float r2 = dot(side,side);
    float width = max(0.,1.-r2);
    float front = clamp(.5+.66*along*l.w,0.,1.);
    float back = clamp(.5+.66*(along-endDist)*l.w,0.,1.);
    float range = (front-back)/(1.+.000068*along*along);
    fog += uColors[i]*(width*width*range/(1.+5.2*r2));
  }
  return fog*(.187*smoothstep(40.,138.,depth));
}

vec3 radiance(vec3 pos, vec3 normal, vec3 dir, float gloss) {
  vec3 sum = vec3(0.);
  vec3 mirror = reflect(dir,normal);
  for(int i=0;i<uCount;i++) {
    vec3 delta = (uLights[i].xyz-pos)*uLights[i].w;
    float d = max(dot(delta,delta),.00001);
    vec3 toward = delta*inversesqrt(d);
    float facing = max(0.,dot(normal,toward));
    float power = (1.-smoothstep(.23,1.66,d))/(1.+2.76*d);
    float edge = max(0.,dot(mirror,toward));
    float glint = edge*edge;
    glint *= glint;
    glint *= glint;
    sum += uColors[i]*power*(.21+.69*facing+gloss*2.4*glint*glint);
  }
  return sum;
}`
