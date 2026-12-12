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

export function illuminate(shader: Program,lights: Light[]|undefined,eye: Vec) {
  const points=lights?.length?collect(lights,eye):[]
  shader.integer('uCount',points.length)
  const gl=shader.gl
  points.forEach(({point:p,color,invRadius,fade},i)=>{
    gl.uniform4f(shader.uniform('uLights['+i+']'),p.x,p.y,p.z,invRadius)
    gl.uniform3f(shader.uniform('uColors['+i+']'),color[0]*fade,color[1]*fade,color[2]*fade)
  })
}

export const lighting = `
uniform int uCount;
uniform vec4 uLights[6];
uniform vec3 uColors[6];

vec3 radiance(vec3 pos, vec3 normal) {
  vec3 sum = vec3(0.);
  for(int i=0;i<uCount;i++) {
    vec3 delta = (uLights[i].xyz-pos)*uLights[i].w;
    float d = max(dot(delta,delta),.00001);
    float facing = max(0.,dot(normal,delta)*inversesqrt(d));
    float power = (1.-smoothstep(.27,1.44,d))/(1.+2.65*d);
    sum += uColors[i]*power*(.32+.68*facing);
  }
  return sum;
}`
