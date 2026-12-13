import { uniforms } from './water.ts'

export const dustVS = `#version 300 es
${uniforms}
out vec4 tint;
flat out vec2 trace;
uniform float uFocal;
uniform vec2 uDensities; // permanent motes, local increment
uniform int uAmbientCount, uSurfaceCount;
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
  float i=float(k%144+1);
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
  // Project a short segment tangent to the spiral onto the image plane.
  // The axial component foreshortens when looking down the stream.
  float force=uForce[slot];
  vec2 radial=axis/radius;
  vec2 side=vec2(-axis.y,axis.x)*(1.479+size*.652);
  side+=radial*(radius-.263)*(.541/(.69+.541*phase));
  vec3 tangent=vec3(side.x,2.63+3.4*size,side.y);
  vec3 change=tangent-p*(dot(tangent,uForward)/max(.15,z));
  vec2 drift=vec2(dot(change,uRight),-dot(change,uUp));
  float projection=uFocal/max(.57,z);
  float speed=(.113+.081*size)*(.26+1.38*force);
  float span=min(7.3,length(drift)*projection*speed/81.);
  float width=clamp(1.351+projection*(.004+.014*size*size),1.33,7.7);
  gl_PointSize=width+span;
  trace=drift*(span/(max(.001,length(drift))*gl_PointSize));
  float life=smoothstep(0.,.12,phase)*(1.-smoothstep(.54,1.,phase));
  float density=life*smoothstep(.24,1.41,d)*(1.-smoothstep(9.,25.,d));
  float glint=pow(.5+.5*cos(32.*phase+8.*a),4.);
  tint=vec4(mix(vec3(.51,.82,.91),vec3(.93,.85,.67),a),
    density*(.121+.247*glint+.281*size)*force
      *(.96+.47*uFrame.y*smoothstep(.82,.99,z/max(d,.001)))*(width/(width+.54*span)));
}
// An advected layer of short-lived blue points in the first few metres.
// Their density follows the local crest field seen through the interface.
void plankton(float i) {
  float size=hash(i+1219.);
  vec2 flow=vec2(.034,-.022)*t;
  vec2 p=mod(vec2(hash(i+800.),hash(i+1742.))*32.+flow-uEye.xz+16.,32.)-16.;
  float h=hash(i+520.);
  h=.119+3.76*h*h;
  vec2 q=p+uEye.xz;
  vec2 bank=textureLod(uAtlas,q*cycles(.0621)+vec2(-.0021,.0014)*t,1.).rg;
  vec2 slope=uFocused>0 ? textureLod(uWaves,q*(1./16.),1.).xy-.5 : (bank-.5)*.71;
  float surfaceNoise=length(slope);
  float colony=smoothstep(.421,.68,bank.x*.61+bank.y*.39);
  float crest=smoothstep(.062,.282,surfaceNoise);
  float pulse=smoothstep(.27,.95,cos(i*3.89+t*(1.03+.98*size)));
  vec3 offset=vec3(p.x,depth-h,p.y);
  offset+=vec3(.112*sin(t*.49+q.y*wave(1.)),.043*sin(t*.77+q.x*wave(1.)),.132*cos(t*.389+q.x*wave(1.)));
  float z=dot(offset,uForward),d=length(offset);
  gl_Position=vec4(dot(offset,uRight)/uScale.x,dot(offset,uUp)/uScale.y,z-.104,z);
  float fade=smoothstep(.17,.73,d)*(1.-smoothstep(8.,15.4,d));
  float glow=colony*fade*uMoon.w*(.37+.631*size)*(.077+1.51*pulse+.84*crest);
  gl_PointSize=clamp((2.7+size*5.2)/max(1.25,d)+1.77*glow+.83,1.,8.);
  tint=vec4(.084,.731,.99,min(.96,glow));
}
void main() {
  trace=vec2(0.);
  if(gl_VertexID>=uAmbientCount) {
    lift(gl_VertexID-uAmbientCount);
    return;
  }
  if(gl_VertexID>=uAmbientCount-uSurfaceCount) {
    plankton(float(gl_VertexID-uAmbientCount+uSurfaceCount));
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
  float h=depth-p.y;
  float glow=0.;
  if(uLunar.w>.001 && h>0. && h<13.) {
    vec2 st=(p.xz+uEye.xz)*cycles(.0621)+vec2(-.0021,.0014)*t;
    vec2 bank=textureLod(uAtlas,st,1.).rg;
    float shear=smoothstep(.47,.7,bank.x*.61+bank.y*.39);
    float spark=smoothstep(.82,.995,pulse)*smoothstep(.32,.71,size);
    glow=shear*spark*uMoon.w*(1.-smoothstep(2.,13.,h));
  }
  gl_PointSize = clamp((1.+8.*size)/max(1.,d)+.71+3.4*mote,.8,8.);
  gl_PointSize+=glow*3.2+uZone.w*(.809+.689*size);
  float light = day*exp(-.029*depth)+uFrame.y*pow(max(z/d,0.),18.);
  tint = vec4(.68-.39*mote,.97,1.,(.14+size*.62)*(.19+light+mote)*(1.-smoothstep(7.,16.,d))*smoothstep(.18,1.,d));
  float flash=smoothstep(.383,.967,pulse);
  tint.rgb*=mix(vec3(1.),vec3(1.148,.946,.797),uZone.w*flash);
  tint.a*=1.+uZone.w*(.651*flash-.31);
  tint.rgb=mix(tint.rgb,vec3(.069,.82,1.),glow);
  tint.a=(tint.a+glow*(1.-smoothstep(3.,14.,d)))*smoothstep(.0,.24,h);
  // Newly admitted points start dark, even if their IDs share
  // a draw call with the moving plankton and the trailing jets.
  float index=i-uDensities.x;
  if(index>0.) tint.a*=smoothstep(0.,max(1.,.38*uDensities.x),uDensities.y-index);
}`

export const dustFS = `#version 300 es
precision highp float;
in vec4 tint;
flat in vec2 trace;
out vec4 pixel;
void main() {
  vec2 p=gl_PointCoord-.5;
  float span=length(trace);
  if(span>.001) p=(p-trace*clamp(dot(p,trace)/(span*span),-.5,.5))/(1.-span);
  pixel=vec4(tint.rgb,tint.a*(1.-smoothstep(.08,.5,length(p))));
}`
