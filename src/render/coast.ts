// Preserve metres across the cliff, the lip and the horizontal shelf.
// The rows of a decoded JPEG run downward. Project the GL normals back
// into the three world planes, then remove their normal component.
export const coastalRock=`
uniform sampler2D uCoastColor,uCoastRelief;
uniform float uCoast;
vec3 rockSample(sampler2D field,vec2 p,vec2 dx,vec2 dy) {
  return textureGrad(field,p,dx,dy).rgb;
}
// Take gradients from the unsplit surface. At a material boundary
// adjacent pixels can be sampling different pairs of maps.
vec3 rockField(sampler2D albedo,sampler2D relief,vec3 q,vec3 w,vec3 dx,vec3 dy,out vec3 slope,out float coarse) {
  vec2 yz=vec2(q.z,-q.y);
  vec2 xy=vec2(q.x,-q.y);
  vec2 aX=vec2(dx.z,-dx.y),aY=vec2(dy.z,-dy.y);
  vec2 cX=vec2(dx.x,-dx.y),cY=vec2(dy.x,-dy.y);
  vec3 base=rockSample(albedo,yz,aX,aY)*w.x+rockSample(albedo,q.xz,dx.xz,dy.xz)*w.y
    +rockSample(albedo,xy,cX,cY)*w.z;
  vec3 left=rockSample(relief,yz,aX,aY),top=rockSample(relief,q.xz,dx.xz,dy.xz);
  vec3 front=rockSample(relief,xy,cX,cY);
  vec2 a=left.rg*2.-1.,b=top.rg*2.-1.,c=front.rg*2.-1.;
  slope=vec3(0.,a.y,a.x)*w.x+vec3(b.x,0.,-b.y)*w.y+vec3(c,0.)*w.z;
  coarse=dot(w,vec3(left.b,top.b,front.b));
  return base;
}
vec3 outcropGrad(vec3 q,inout vec3 n,inout float rough,float amount,vec3 dx,vec3 dy) {
  vec3 w=n*n;
  w*=w;
  w/=max(.001,dot(w,vec3(1.)));
  vec3 slope;
  float coarse;
  vec3 base=rockField(uCoastColor,uCoastRelief,q,w,dx,dy,slope,coarse);
  n=normalize(n+(slope-n*dot(slope,n))*amount*1.43);
  rough=mix(rough,clamp(coarse,.35,.98),amount);
  return base;
}
vec3 outcrop(vec3 p,inout vec3 n,inout float rough,float amount) {
  return outcropGrad(p*.5,n,rough,amount,dFdx(p)*.5,dFdy(p)*.5);
}
`

// Loose aggregate is deposited at variable thickness. Sand ripples
// survive in the channels between patches. Tile direction changes with
// the cross-slope current rather than following each terrain mesh.
export const rubble=`
uniform sampler2D uSedimentColor,uSedimentRelief;
uniform float uSediment;
uniform sampler2D uShoreColor,uShoreRelief;
uniform float uShore;

// Coarser shell hash collects along the sides of calmer, finer channels.
// A tangent basis rotated with the bedding keeps relief oriented in metres.
vec3 lagoon(vec3 p,vec3 color,inout vec3 n,inout float gloss,vec4 a,vec4 b,float rock,float lee) {
  float light=1.-smoothstep(22.,40.,depth-vPoint.y);
  float shore=light*(1.-smoothstep(.19,.46,uZone.x))*uShore;
  float amount=shore*(1.-smoothstep(11.,26.,length(vPoint)))*(1.-rock);
  if(amount<=0.) return color;
  vec2 uv=p.xz*cycles(.371)+vec2(p.z,-p.x)*cycles(.159)+.032*a.rg;
  vec3 grains=texture(uShoreColor,uv,.252).rgb;
  vec3 relief=texture(uShoreRelief,uv,.417).rgb;
  vec2 xy=relief.rg*2.-1.;
  vec3 tilt=vec3(.92*xy.x+.393*xy.y,0.,.393*xy.x-.92*xy.y);
  float fragments=smoothstep(.38,.71,.41*a.g+.49*b.r+.113*vUv.y+.27*length(xy)+.084*lee);
  float load=amount*(.479+.467*fragments);
  n=normalize(n+load*1.46*(tilt-n*dot(tilt,n)));
  gloss=mix(gloss,.076*(1.-relief.b),load);
  vec3 shell=sqrt(grains)*vec3(2.27,2.459,2.683);
  vec3 mineral=shell*(1.-.186*fragments+.121*b.r);
  color=mix(color,min(vec3(1.06),mineral),load);
  // A much finer transverse band resolves the crushed grains on top
  // of the larger deposits. Reuse the same shell spectrum and slopes.
  float collect=smoothstep(.237,.794,.61*b.r+.287*a.g+.232*lee);
  float close=amount*(.353+.59*collect)*(1.-smoothstep(.796,2.75,length(vPoint)));
  if(close>0.) {
    vec2 fine=p.xz*cycles(1.14)+vec2(-p.z,p.x)*cycles(1.692)+.047*b.rg;
    vec3 chips=sqrt(texture(uShoreColor,fine,.338).rgb);
    vec2 m=texture(uShoreRelief,fine,.593).rg*2.-1.;
    vec3 ridge=vec3(.558*m.x-.83*m.y,0.,-.83*m.x-.558*m.y);
    n=normalize(n+close*1.07*(ridge-n*dot(ridge,n)));
    vec3 base=clamp(chips*vec3(2.891,3.291,3.788),vec3(.29),vec3(1.57));
    color*=mix(vec3(1.),base,close*.435);
  }
  return color*(1.-.154*lee*amount);
}
float fragmentsAt(vec4 a,vec4 b,vec4 c) {
  return smoothstep(.36,.65,.56*a.g+.418*b.r+.18*c.g)*smoothstep(.377,.683,uZone.x)*uSediment;
}
vec3 scree(vec3 p,vec3 color,inout vec3 n,inout float gloss,vec4 a,vec4 b,vec4 c,float rock) {
  float range=length(vPoint);
  float cold=smoothstep(.377,.683,uZone.x)*(1.-smoothstep(55.,81.,depth));
  if(cold<=0. || uSediment<=0. || range>32.) return color;
  float shore=1.-smoothstep(15.,32.,range);
  vec2 st=p.xz*cycles(.319)+vec2(-p.z,p.x)*cycles(.113)+.071*a.rg;
  float access=fragmentsAt(a,b,c);
  vec3 chips=texture(uSedimentColor,st).rgb;
  vec3 relief=texture(uSedimentRelief,st).rgb;
  vec2 slope=relief.rg*2.-1.;
  float coarse=relief.b;
  float exposed=access*smoothstep(.26,.78,n.y);
  float amount=shore*exposed*(1.-.92*rock)*(1.-smoothstep(55.,81.,depth));
  if(vMat==0) {
    color=mix(color,sqrt(chips)*vec3(1.,1.09,1.17),amount*.96);
    vec3 bump=vec3(slope.x-.354*slope.y,0.,-.354*slope.x-slope.y);
    n=normalize(n+amount*.89*(bump-n*dot(n,bump)));
    gloss=mix(gloss,.11*(1.-coarse),amount);
  }
  if(uCoast>0. && range<22.) {
    float worn=min(uCoast,uSediment)*cold*smoothstep(.51,.68,uZone.x)*(1.-smoothstep(11.,22.,range))*rock;
    vec3 shelf=outcrop(p,n,coarse,worn);
    color=mix(color,sqrt(shelf)*(.99+.72*color),worn*.76);
    gloss=mix(gloss,.11*(1.-coarse),worn);
  }
  return color;
}
`
