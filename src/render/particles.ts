import { uniforms } from './water.ts'

export const dustVS = `#version 300 es
${uniforms}
out vec4 tint;
float hash(float p) {
  vec3 q = fract(vec3(p)*vec3(.1031,.103,.0973));
  q += dot(q,q.yzx+33.33);
  return fract((q.x+q.y)*q.z);
}
void main() {
  float i = float(gl_VertexID+1);
  vec3 origin = vec3(hash(i),hash(i+10000.),hash(i+20000.))*32.;
  float size = hash(i+40000.);
  vec3 flow = vec3(t*(.044+.042*size),t*(.021*size-.015),t*.041);
  vec3 p = mod(origin-uEye+flow+16.,32.)-16.;
  p.xz += vec2(.21*sin(p.y+t*.44),.15*cos(p.y-t*.5));
  float z = dot(p,uForward);
  gl_Position=vec4(dot(p,uRight)/uScale.x,dot(p,uUp)/uScale.y,z-.104,z);
  float d = length(p);
  float pulse = (.5+.5*cos(t*(.48+size)+i));
  float mote = step(.75,size)*(1.-day)*pulse*pulse*exp(-depth*.021);
  gl_PointSize = clamp((1.+8.*size)/max(1.,d)+.71+3.4*mote,.8,8.);
  float light = day*exp(-.029*depth)+uFrame.y*pow(max(z/d,0.),18.);
  tint = vec4(.68-.39*mote,.97,1.,(.14+size*.62)*(.19+light+mote)*(1.-smoothstep(7.,16.,d))*smoothstep(.18,1.,d));
}`

export const dustFS = `#version 300 es
precision highp float;
in vec4 tint;
out vec4 pixel;
void main() {
  pixel=vec4(tint.rgb,tint.a*(1.-smoothstep(.08,.5,length(gl_PointCoord-.5))));
}`
