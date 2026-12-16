// Keep the sampling and reconstruction programs on the same depth convention.
export const eyeDepth=`
float eye(vec2 p){
  float z = textureLod(uDepth,p,0.).r;
  return .052*uFar / max(.052,uFar-z*(uFar-.052));
}
`

const receiver=`
// Select an actual full-resolution texel in each 2 x 2 block. The
// same formula positions a tap relative to the reconstruction point.
vec2 tapCentre(vec2 cell) {
  vec2 axis=mod(cell+floor(cell.yx*.5),2.);
  return 2.*cell+.5+axis;
}
`

export const contactFS=`#version 300 es
precision highp float;
uniform highp sampler2D uDepth;
uniform vec2 uPixel,uScale;
uniform float uFar;
out vec4 pixel;
${receiver}
${eyeDepth}
// Reconstruct the local tangent plane from the more continuous
// neighbour. Reproject using the actual texel centre even at silhouettes.
vec3 toSample(vec2 p,float z,vec3 view,vec2 steps) {
  vec2 q=clamp(p+steps*uPixel,.5*uPixel,1.-.5*uPixel);
  float t=eye(q);
  return vec3(2.*uScale*(q-p)*t,0.)+view*(t-z);
}
vec3 tangentAt(vec2 p,float z,vec3 view,vec2 stepAxis,out float jump) {
  vec3 a=toSample(p,z,view,stepAxis);
  vec3 b=toSample(p,z,view,-stepAxis);
  // A nearly linear slope has opposite changes in depth. A jump
  // on one side can also mean partial MSAA coverage by a thin edge.
  jump=abs(a.z+b.z);
  return abs(a.z)<abs(b.z)?a:-b;
}
// Separate the height of a low lip from the evidence that a neighbouring
// observation faces the same way. Discount isolated strips.
vec2 elevation(vec3 h,vec3 n,float bias) {
  float r2=max(dot(h,h),1.e-10);
  float height=max(0.,dot(h,n)-bias);
  float along=max(0.,r2-height*height);
  float ratio=height*height/r2;
  float fade=(1.-smoothstep(.092,.243,r2))*(1.-smoothstep(.0,.187,along));
  return vec2(fade*smoothstep(.002,.275,ratio),smoothstep(.002,.086,ratio));
}
// Estimate the contribution of an inclined surface continuing between
// probes. Its intersection with the receiving plane can be near the
// eye ray even when the first visible sample is far along that face.
vec4 face(vec3 a,vec3 b,vec3 n) {
  vec3 delta=b-a;
  float low=dot(a,n),rise=dot(delta,n);
  float slope=rise*rise/max(1.e-9,dot(delta,delta));
  float match=smoothstep(.003,.015,low)*smoothstep(.012,.112,rise)*smoothstep(.39,.92,slope);
  vec3 foot=a-delta*min(5.,low/max(.009,rise));
  float visible=max(0.,1.-dot(foot,foot)*4.42);
  return vec4(foot+delta*(.119/max(.009,rise)),visible*visible*match);
}
float sector(vec2 p,float z,vec3 view,vec3 n,vec2 dir,float radius,float bias,float metric) {
  vec3 y=toSample(p,z,view,round(dir*max(3.,radius*.726)));
  vec3 w=toSample(p,z,view,round(dir*radius));
  // Reproject a point 119 mm up the predicted face. Look for a nearby
  // feature there before trusting the fit across a possible water gap.
  vec4 fit=face(y*metric,w*metric,n);
  vec2 stepNear=dir*max(2.,radius*.105);
  if(fit.w>.003) stepNear=(fit.xy-view.xy*fit.z)*.5/(max(.1,z*metric+fit.z)*uScale*uPixel);
  vec3 x=toSample(p,z,view,round(stepNear))*metric;
  vec2 a=elevation(x,n,bias),b=elevation(y*metric,n,bias),c=elevation(w*metric,n,bias);
  vec3 middle=toSample(p,z,view,round(dir*max(2.,radius*.346)))*metric;
  vec2 m=elevation(middle,n,bias);
  float support=max(min(a.y,b.y),min(b.y,c.y));
  float single=max(max(.147*a.x,.173*b.x),max(.51*c.x,.222*m.x));
  float low=mix(single,.91*max(max(a.x,m.x),max(b.x,c.x)),support);
  float anchor=smoothstep(.002,.031,dot(x,n))*(1.-smoothstep(.145,.246,dot(x,x)));
  return max(low,fit.w*anchor);
}
float contact(vec2 p,float z) {
  vec3 view=vec3((2.*p-1.)*uScale,1.);
  float left,down;
  vec3 dx=tangentAt(p,z,view,vec2(1.,0.),left);
  vec3 dy=tangentAt(p,z,view,vec2(0.,1.),down);
  vec3 axis=cross(dy,dx);
  float valid=dot(axis,axis);
  if(valid<1.e-16) return 0.;
  vec3 n=axis*inversesqrt(valid);
  // Bring the neighbourhood of a close receiver into the same units
  // as the face fit. Reprojection still uses the original eye ray.
  float metric=1./max(.088,mix(.451*z,1.,smoothstep(.37,1.25,z)));
  float texel=2.*uPixel.y*uScale.y*z*metric;
  // Stratify the hemisphere in screen space. The sequence does not
  // depend on time, so a stationary scene has no sampling motion.
  vec2 cell=floor(gl_FragCoord.xy);
  vec2 phase=fract(mat2(.618034,.245122,-.314159,.56984)*cell);
  float angle=phase.x*.448798951;
  float radius=max(.422/texel,5.)*(1.+.181*(phase.y-.5));
  float bias=.00058+.049*texel;
  float total=0.;
  vec2 dir=vec2(cos(angle),sin(angle));
  for(int i=0;i<14;i++) {
    total+=sector(p,z,view,n,dir,radius,bias,metric);
    dir=dir*.9009689+vec2(-dir.y,dir.x)*.4338837;
  }
  return total/14.;
}
void main() {
  vec2 p=min(1.-.5*uPixel,tapCentre(floor(gl_FragCoord.xy))*uPixel);
  float z=eye(p);
  if(z>=15. || .026/(z*uPixel.y)<=.51){
    pixel=vec4(0.,1.,1.,1.);
    return;
  }
  // Metres in two bytes with a quarter-millimetre step.
  float code=round(4096.*z);
  pixel=vec4(contact(p,z),floor(code/256.)/255.,mod(code,256.)/255.,1.);
}
`

// Narrow pairs protect fine silhouettes at a distance.
export const localShade = `
float fold(vec2 p, vec2 r, float z, float range){
  vec2 d = (z-vec2(eye(p+r),eye(p-r)))/range;
  float fade = 1.-smoothstep(.65,1.42,max(abs(d.x),abs(d.y)));
  return fade*smoothstep(.012,.55,d.x+d.y);
}
float localShade(vec2 p,float z) {
  vec2 s=uPixel*clamp(.026/(z*uPixel.y),1.51,10.);
  float range=.202+.0036*z;
  return fold(p,s*vec2(1.,.19),z,range)+fold(p,s*vec2(-.19,1.),z,range)
    +fold(p,s*vec2(.32,.47),z,range*.63)+fold(p,s*vec2(.47,-.32),z,range*.63);
}
${receiver}
uniform highp sampler2D uContact;
float gatherShade(vec2 p,float z) {
  vec2 where=p/uPixel;
  vec2 tile=floor(.5*where);
  vec2 border=round(1./uPixel)-.5;
  ivec2 end=textureSize(uContact,0)-1;
  float weighted=0.,total=0.;
  float band=.001+z*(.008+uPixel.y*5.);
  for(int y=-2;y<=2;y++) for(int x=-2;x<=2;x++) {
    ivec2 cell=clamp(ivec2(tile)+ivec2(x,y),ivec2(0),end);
    vec3 sampleValue=texelFetch(uContact,cell,0).rgb;
    float depth=dot(sampleValue.gb,vec2(256.,1.))*(255./4096.);
    vec2 d=min(tapCentre(vec2(cell)),border)-where;
    float dz=(depth-z)/band;
    float w=exp2(-.061*dot(d,d)-dz*dz);
    weighted+=sampleValue.r*w;
    total+=w;
  }
  vec2 dx=vec2(uPixel.x,0.),dy=vec2(0.,uPixel.y);
  float x=abs(eye(p+dx)+eye(p-dx)-2.*z);
  float y=abs(eye(p+dy)+eye(p-dy)-2.*z);
  float edge=smoothstep(1.5,7.81,max(x,y)/(2.*uPixel.y*uScale.y*z));
  return (1.-.612*edge)*weighted/max(.06,total);
}
`
