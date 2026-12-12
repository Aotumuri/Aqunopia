import { uniforms } from './water.ts'

export const dustVS = `#version 300 es
${uniforms}
out vec4 tint;
uniform int uAmbientCount;
uniform vec4 uLift[4];
uniform vec4 uForce;
float hash(float p) {
  vec3 q = fract(vec3(p)*vec3(.1031,.103,.0973));
  q += dot(q,q.yzx+33.33);
  return fract((q.x+q.y)*q.z);
}
// Follow an integrated phase so a change in flow cannot reset a trail.
// Subscribe only the extra point range. Ambient points keep their IDs.
void lift(int k) {
  float i=float(k+1);
  int slot=k/144;
  vec4 source=uLift[slot];
  float size=hash(i+300.);
  float a=hash(i+500.);
  float phase=fract(a+source.w*(.113+.081*size));
  float theta=6.283185*hash(i+370.)+phase*(1.479+size*.652);
  float radius=.263+(.69+.541*phase)*sqrt(hash(i+733.));
  vec2 axis=vec2(cos(theta),sin(theta))*radius;
  vec3 p=source.xyz+vec3(axis.x,phase*(2.63+3.4*size),axis.y);
  float d=length(p);
  float z=dot(p,uForward);
  gl_Position=vec4(dot(p,uRight)/uScale.x,dot(p,uUp)/uScale.y,z-.104,z);
  gl_PointSize=clamp(.86+(.9+size*3.89)/max(.97,d),1.,4.7);
  float life=smoothstep(0.,.12,phase)*(1.-smoothstep(.54,1.,phase));
  float density=life*smoothstep(.24,1.41,d)*(1.-smoothstep(9.,25.,d));
  float glint=pow(.5+.5*cos(32.*phase+8.*a),4.);
  tint=vec4(mix(vec3(.51,.82,.91),vec3(.93,.85,.67),a),
    density*(.132+.33*glint+.31*size)*uForce[slot]);
}
void main() {
  if(gl_VertexID>=uAmbientCount) {
    lift(gl_VertexID-uAmbientCount);
    return;
  }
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
