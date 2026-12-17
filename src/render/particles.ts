import { entrained } from './windrow.ts'
import { advection } from './advection.ts'
import { uniforms } from './water.ts'

export const dustVS = `#version 300 es
${uniforms}
${advection}
${entrained}
uniform mat4 projectionMatrix;
uniform int uCount;
uniform vec4 uLights[6],uCones[6];
uniform vec3 uColors[6];
uniform float uPeaks[6];
out vec4 tint;
flat out vec2 trace;
flat out vec2 flake;
uniform float uFocal;
uniform vec3 uTravel;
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
      *(.96+.47*uFrame.y*illumination(p))*(width/(width+.54*span)));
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
  vec2 bank=textureLod(uAtlas,q*cycles(.0621)+vec2(-.0021,.0014)*uWeather.w,1.).rg;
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

// Keep the low 17 bits for the index. Four-second flights need 14 bits above it.
vec3 grain(uint key) {
  uvec3 v=uvec3(key)^uvec3(0xb4c50231u,0x05449375u,0xff0a9ce8u);
  v=(v^(v>>16u))*0x7feb352du;
  v=(v^(v>>15u))*0x846ca68bu;
  return vec3(v>>8u)/16777216.;
}

bool scatterPoint(float i,out vec3 p,out float extent,out float life,out float size,out float clock) {
  // Change generation at zero intensity. A half flight plus the
  // visible radius must fit inside the tile, even on its fastest axis.
  float scale=(gl_VertexID&1)==0 ? .5 : 1.;
  float bound=16.*scale;
  float period=(gl_VertexID&2)==0 ? bound : .5*bound;
  float age=uPhase.w/period+hash(i+726.);
  uint key=uint(i)|((uint(age)%uint(65536./period))<<17u);
  float phase=fract(age);
  clock=phase*period;
  vec3 seed=grain(key)*32.;
  vec3 origin=mod(seed*scale-uEye+bound,bound*2.)-bound;
  extent=((gl_VertexID&2)==0 ? 12. : 14.19)*scale;
  // The maximum 0.41 horizontal and 0.086 vertical speed imply
  // a conservative 0.42 m/s. Reject the swept sphere before noise.
  float delta=(phase-.5)*period;
  float reach=extent+.42*abs(delta)+.001;
  if(dot(origin,origin)>=reach*reach || dot(origin,uForward)<extent-reach) return false;
  size=hash(i+40000.);
  life=smoothstep(0.,.16,phase)*(1.-smoothstep(.79,1.,phase));
  p=origin+travel(origin,delta,.003+.049*size*size);
  return true;
}

// Project camera translation over a short exposure. Keep the resolved
// width independent of trail length and spread the original energy.
void expose(vec3 p,float z) {
  vec3 change=p*(dot(uTravel,uForward)/z)-uTravel;
  vec2 path=vec2(dot(change,uRight),-dot(change,uUp));
  float speed=length(path);
  float width=gl_PointSize;
  float span=min(16.,speed*uFocal/(max(.47,z)*96.));
  gl_PointSize=width+span;
  trace=path*(span/(max(.0001,speed)*gl_PointSize));
  tint.a*=width/(width+1.63*span);
}

// Rising specks below the unresolved return. Follow the same moving
// banks as the water column and taper a packet before its next birth.
void airPocket(float i) {
  float id=floor(i*.125);
  float age=fract(hash(id+1231.)+uWeather.z*.204);
  float size=hash(i+998.);
  float drift=1.-age*(.541+.459*size);
  vec2 centre=vec2(hash(id+170.),hash(id+1902.))*16.;
  vec2 offset=(vec2(hash(i+815.),hash(i+618.))-.5)*(.221+age*.374);
  vec2 p=mod(centre+offset+uWeather.xy-uEye.xz+8.,16.)-8.;
  float height=.105+1.13*hash(id+781.)*hash(id+276.);
  vec2 spot=uEye.xz+p;
  vec3 wave=textureLod(uWaves,spot*(1./16.),1.64).rgb-.5;
  float h=drift*height+.134*hash(i+113.);
  vec3 q=vec3(p.x,depth-h+wave.z*(.68-.46*min(1.,h)),p.y);
  float z=dot(q,uForward),d=length(q);
  gl_Position=project(q,z);
  gl_PointSize=1.;
  tint=vec4(0.);
  if(d>7.92 || z<.12) return;
  float bank=aeration(spot,h).x;
  float breakage=smoothstep(.02,.245,.042+length(wave.xy));
  float life=smoothstep(.0,.136,age)*(1.-smoothstep(.69,.998,age));
  float sun=smoothstep(.54,.91,day)*exposure();
  float fade=smoothstep(.096,.714,d)*(1.-smoothstep(4.1,7.92,d))*(1.-smoothstep(7.1,9.,depth));
  float rotation=floor((1.61+.83*size)*(5000./6.283185)+.5)*(6.283185/5000.);
  float glint=.26+.94*smoothstep(.11,.99,cos(i*.623+uWeather.z*rotation));
  float beam=max(.0,dot(q/d,uSun));
  float power=life*sun*fade*(.061+bank*1.731)*(.581+.662*breakage);
  gl_PointSize=clamp(1.47+uFocal*(.00062+.0034*size*size)/max(.34,z),1.,9.2);
  tint=vec4(.917,.968,1.,min(.93,power*glint*(.731+.67*beam*beam)));
  expose(q,z);
}

void main() {
  trace=vec2(0.);
  flake=vec2(0.);
  if(gl_VertexID>=uAmbientCount) {
    lift(gl_VertexID-uAmbientCount);
    return;
  }
  if(gl_VertexID>=uAmbientCount-uSurfaceCount) {
    float i=float(gl_VertexID-uAmbientCount+uSurfaceCount);
    if(uLunar.w>.001) plankton(i);
    else airPocket(i);
    return;
  }
  float i=float(gl_VertexID+1);
  float size,life,extent,clock;
  vec3 p;
  gl_Position=vec4(2.,2.,2.,1.);
  tint=vec4(0.);
  gl_PointSize=1.;
  if(!scatterPoint(i,p,extent,life,size,clock)) return;
  float z=dot(p,uForward);
  gl_Position=project(p,z);
  float d=length(p);
  float h=depth-p.y;
  float fine=float((gl_VertexID&2)!=0);
  if(d>=extent || h<=0. || z<.052 || d<=.15) return;
  if(any(greaterThan(abs(gl_Position.xy),vec2(1.29*z)))) return;
  float pulse=.5+.5*cos(clock*(.48+size)+i);
  float mote=step(.75,size)*(1.-day)*pulse*pulse*exp(-depth*.021);
  float glow=0.;
  if(uLunar.w>.001 && h<13.) {
    vec2 st=(p.xz+uEye.xz)*cycles(.0621)+vec2(-.0021,.0014)*uWeather.w;
    vec2 bank=textureLod(uAtlas,st,1.).rg;
    float shear=smoothstep(.47,.7,bank.x*.61+bank.y*.39);
    float spark=smoothstep(.82,.995,pulse)*smoothstep(.32,.71,size);
    glow=shear*spark*uMoon.w*(1.-smoothstep(2.,13.,h));
  }

  // Millimetre flakes in front of the observer. Resolved grains vary
  // with the focal length. Nearby defocus spreads a finite exposure.
  float broad=size*size;
  float beam=illumination(p)*uFrame.y;
  float dim=smoothstep(17.,126.,depth);
  float projected=uFocal*(.0042+.025*broad*size)/max(z,.59);
  float roll=clock*(.26+size*.718)+hash(124.+i)*6.283185;
  vec3 normal=normalize(vec3(sin(roll),cos(roll),sin(i)+.51*sin(.381*roll)));
  vec3 across=normal-p*(dot(p,normal)/(d*d));
  float skew=smoothstep(1.2,5.,projected)*(.674+1.52*pulse);
  flake=vec2(dot(uRight,across),-dot(uUp,across))*skew;
  float blur=1.-smoothstep(.18,1.83+1.57*dim,d);
  float span=clamp(projected+1.48+dim*(.936+1.43*size)+blur*(8.3+13.*dim),1.,41.);
  gl_PointSize=span+3.4*mote+3.2*glow+uZone.w*(.809+.689*size);
  float daylight=day*exp(-.029*h);
  float luminance=.146+.52*daylight+.28*uGain+.094*dim+.085*uZone.w;
  float catchLight=.534+.571*abs(dot(p/d,normal));
  float incidence=beam*(.69+beam)*1.244*catchLight/(1.+.017*d*d);
  float flash=smoothstep(.383,.967,pulse);
  float falling=(.14+.453*broad+.168*flash)*(1.-.714*dim*fine);
  vec3 c=mix(vec3(.678,.936,1.),vec3(1.,.928,.729),hash(i+2034.)*dim);
  c*=vec3(luminance+incidence+mote)+1.6*pool(p);
  c*=mix(vec3(1.),vec3(.91,1.046,.951),dim);
  c*=mix(vec3(1.),vec3(1.148,.946,.797),uZone.w*flash);
  c=mix(c,vec3(.069,.82,1.),sat(glow+.38*mote));
  float focus=(.67+.33*flash)*(1.-(.91+.064*dim)*blur);
  float v=(falling*focus+glow*(1.-smoothstep(3.,12.,d)));
  v*=life*smoothstep(.17,.77,d)*(1.-smoothstep(.569*extent,extent,d))*smoothstep(0.,.24,h);
  tint=vec4(c,v);
  expose(p,z);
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
