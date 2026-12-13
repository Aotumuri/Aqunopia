import { advection } from './advection.ts'
import { uniforms } from './water.ts'

export const dustVS = `#version 300 es
${uniforms}
${advection}
uniform mat4 projectionMatrix;
uniform int uCount;
uniform vec4 uLights[6],uCones[6];
uniform vec3 uColors[6];
uniform float uPeaks[6];
out vec4 tint;
flat out vec2 trace;
flat out vec2 flake;
uniform float uFocal;
uniform vec2 uDensities; // permanent motes, local increment
uniform int uAmbientCount, uSurfaceCount;
uniform vec4 uLift[4];
uniform vec4 uForce;
vec4 project(vec3 p,float z) {
  return projectionMatrix*vec4(dot(p,uRight),dot(p,uUp),-z,1.);
}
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
  gl_Position=project(p,z);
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
  gl_Position=project(offset,z);
  float fade=smoothstep(.17,.73,d)*(1.-smoothstep(8.,15.4,d));
  float glow=colony*fade*uMoon.w*(.37+.631*size)*(.077+1.51*pulse+.84*crest);
  gl_PointSize=clamp((2.7+size*5.2)/max(1.25,d)+1.77*glow+.83,1.,8.);
  tint=vec4(.084,.731,.99,min(.96,glow));
}
// A cone only catches particles on its own side of an aperture.
vec3 pool(vec3 p) {
  vec3 light=vec3(0.);
  for(int k=0;k<uCount;k++) {
    vec3 r=(uLights[k].xyz-p)*uLights[k].w;
    float q=dot(r,r);
    if(q>1.45) continue;
    float aperture=1.;
    if(uPeaks[k]>0.) {
      vec3 toward=r*inversesqrt(max(.00001,q));
      aperture=.066+1.7*smoothstep(0.,1.,dot(uCones[k],vec4(toward,1.)));
    }
    light+=uColors[k]*(aperture*(1.-smoothstep(.32,1.45,q))/(1.+6.3*q));
  }
  return light/(1.+light);
}

// Keep the generation and the index in distinct halves of each key.
vec3 grain(uint key) {
  uvec3 v=uvec3(key)^uvec3(0xb4c50231u,0x05449375u,0xff0a9ce8u);
  v=(v^(v>>16u))*0x7feb352du;
  v=(v^(v>>15u))*0x846ca68bu;
  return vec3(v>>8u)/16777216.;
}

vec3 scatterPoint(float i,out float life,out float size,out float scale,out float clock) {
  // The generation changes at zero intensity. Keep the displacement
  // below 3.3 m so a centre cannot wrap into the visible 12 m sphere.
  scale=(gl_VertexID&1)==0 ? .5 : 1.;
  float period=16.*scale;
  float age=uPhase.w/period+hash(i+726.);
  uint key=uint(i)|((uint(age)%uint(65536./period))<<16u);
  float phase=fract(age);
  clock=phase*period;
  size=hash(i+40000.);
  life=smoothstep(0.,.16,phase)*(1.-smoothstep(.79,1.,phase));
  vec3 seed=grain(key)*32.;
  vec3 origin=mod(seed*scale-uEye+period,period*2.)-period;
  return origin+travel(origin,(phase-.5)*period,.003+.049*size*size);
}

void main() {
  trace=vec2(0.);
  flake=vec2(0.);
  if(gl_VertexID>=uAmbientCount) {
    lift(gl_VertexID-uAmbientCount);
    return;
  }
  if(gl_VertexID>=uAmbientCount-uSurfaceCount) {
    plankton(float(gl_VertexID-uAmbientCount+uSurfaceCount));
    return;
  }
  float i=float(gl_VertexID+1);
  float size,life,scale,clock;
  vec3 p=scatterPoint(i,life,size,scale,clock);
  float z=dot(p,uForward);
  gl_Position=project(p,z);
  float d=length(p);
  float h=depth-p.y;
  tint=vec4(0.);
  gl_PointSize=1.;
  if(d>=12.*scale || h<=0. || z<.052 || d<=.15) return;
  float pulse=.5+.5*cos(clock*(.48+size)+i);
  float mote=step(.75,size)*(1.-day)*pulse*pulse*exp(-depth*.021);
  float glow=0.;
  if(uLunar.w>.001 && h<13.) {
    vec2 st=(p.xz+uEye.xz)*cycles(.0621)+vec2(-.0021,.0014)*t;
    vec2 bank=textureLod(uAtlas,st,1.).rg;
    float shear=smoothstep(.47,.7,bank.x*.61+bank.y*.39);
    float spark=smoothstep(.82,.995,pulse)*smoothstep(.32,.71,size);
    glow=shear*spark*uMoon.w*(1.-smoothstep(2.,13.,h));
  }

  // Millimetre flakes in front of the observer. Resolved grains vary
  // with the focal length. Nearby defocus spreads a finite exposure.
  float broad=size*size;
  float beam=smoothstep(uFlood.x,uFlood.y,z/d)*uFlood.z*uFrame.y;
  float dim=smoothstep(17.,126.,depth);
  float projected=uFocal*(.0042+.025*broad*size)/max(z,.59);
  float roll=clock*(.26+size*.718)+hash(124.+i)*6.283185;
  vec3 normal=normalize(vec3(sin(roll),cos(roll),sin(i)+.51*sin(.381*roll)));
  vec3 across=normal-p*(dot(p,normal)/(d*d));
  float skew=smoothstep(1.2,5.,projected)*(.674+1.52*pulse);
  flake=vec2(dot(uRight,across),-dot(uUp,across))*skew;
  float blur=1.-smoothstep(.18,1.83,d);
  float span=clamp(projected+1.48+dim*(.736+1.21*size)+8.3*blur,1.,23.);
  gl_PointSize=span+3.4*mote+3.2*glow+uZone.w*(.809+.689*size);
  float daylight=day*exp(-.029*h);
  float luminance=.146+.52*daylight+.28*uGain+.155*dim+.085*uZone.w;
  float catchLight=.649+.52*abs(dot(p/d,normal));
  float incidence=beam*(.47+beam)*1.41*catchLight/(1.+.017*d*d);
  float flash=smoothstep(.383,.967,pulse);
  float falling=.14+.453*broad+.168*flash;
  vec3 c=mix(vec3(.678,.936,1.),vec3(1.,.928,.729),hash(i+2034.)*dim);
  c*=vec3(luminance+incidence+mote)+1.6*pool(p);
  c*=mix(vec3(1.),vec3(1.148,.946,.797),uZone.w*flash);
  c=mix(c,vec3(.069,.82,1.),sat(glow+.38*mote));
  float focus=(.67+.33*flash)*(1.-.91*blur);
  float v=(falling*focus+glow*(1.-smoothstep(3.,12.,d)));
  v*=life*smoothstep(.17,.77,d)*(1.-smoothstep(6.,12.,d/scale))*smoothstep(0.,.24,h);
  tint=vec4(c,v);
  // Newly admitted points start dark, even if their IDs share
  // a draw call with the moving plankton and the trailing jets.
  float index=i-uDensities.x;
  if(index>0.) tint.a*=smoothstep(0.,max(1.,.38*uDensities.x),uDensities.y-index);
}`

export const dustFS = `#version 300 es
precision highp float;
in vec4 tint;
flat in vec2 trace;
flat in vec2 flake;
out vec4 pixel;
void main() {
  vec2 p=gl_PointCoord-.5;
  float span=length(trace);
  if(span>.001) p=(p-trace*clamp(dot(p,trace)/(span*span),-.5,.5))/(1.-span);
  float shortAxis=dot(p,flake);
  float r=sqrt(dot(p,p)+1.76*shortAxis*shortAxis);
  pixel=vec4(tint.rgb,tint.a*(1.-smoothstep(.056,.5,r)));
}`
