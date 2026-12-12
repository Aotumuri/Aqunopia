import { distance, sub, type Color, type Vec } from '../core/math.ts'
import type { Program } from './gl.ts'

export interface Light { p: Vec, color: Color, reach: number }
const limit=6

// Fade through the seventh influence at the edge of the active set. A
// camera moving through a dense field never swaps two strong lights abruptly.
export function collect(lights: Light[],eye: Vec) {
  const ranked=lights.map(source=>({source,weight:distance(eye,source.p)/(source.reach+12)}))
    .filter(item=>item.weight<3.6)
    .sort((a,b)=>a.weight-b.weight)
  const cutoff=ranked[limit]?.weight??3.6
  return ranked.slice(0,limit).map(({source,weight})=>({
    point:sub(source.p,eye),color:source.color,
    invRadius:1/source.reach,fade:Math.min(1,(cutoff-weight)*3.8),
  }))
}

export function illuminate(shader: Program,points: ReturnType<typeof collect>) {
  shader.integer('uCount',points.length)
  const gl=shader.gl
  points.forEach(({point:p,color,invRadius,fade},i)=>{
    gl.uniform4f(shader.uniform('uLights['+i+']'),p.x,p.y,p.z,invRadius)
    gl.uniform3f(shader.uniform('uColors['+i+']'),color[0]*fade,color[1]*fade,color[2]*fade)
  })
}

export const lighting = `
uniform highp int uCount;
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
