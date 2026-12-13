// Preserve metres across the cliff, the lip and the horizontal shelf.
// The rows of a decoded JPEG run downward. Project the GL normals back
// into the three world planes, then remove their normal component.
export const coastalRock=`
uniform sampler2D uCoastColor,uCoastNormal,uCoastRough;
uniform float uCoast;
vec3 outcrop(vec3 p,inout vec3 n,inout float rough,float amount) {
  vec3 w=n*n;
  w*=w;
  w/=max(.001,dot(w,vec3(1.)));
  vec3 q=p*.5;
  vec2 yz=vec2(q.z,-q.y);
  vec2 xy=vec2(q.x,-q.y);
  vec3 base=texture(uCoastColor,yz).rgb*w.x+texture(uCoastColor,q.xz).rgb*w.y
    +texture(uCoastColor,xy).rgb*w.z;
  vec2 a=texture(uCoastNormal,yz).rg*2.-1.;
  vec2 b=texture(uCoastNormal,q.xz).rg*2.-1.;
  vec2 c=texture(uCoastNormal,xy).rg*2.-1.;
  vec3 slope=vec3(0.,a.y,a.x)*w.x+vec3(b.x,0.,-b.y)*w.y+vec3(c,0.)*w.z;
  n=normalize(n+(slope-n*dot(slope,n))*amount*1.43);
  float coarse=texture(uCoastRough,yz).r*w.x+texture(uCoastRough,q.xz).r*w.y
    +texture(uCoastRough,xy).r*w.z;
  rough=mix(rough,clamp(coarse,.35,.98),amount);
  return base;
}
`

// Loose aggregate is deposited at variable thickness. Sand ripples
// survive in the channels between patches. Tile direction changes with
// the cross-slope current rather than following each terrain mesh.
export const rubble=`
uniform sampler2D uSedimentColor,uSedimentNormal,uSedimentRough;
uniform float uSediment;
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
  vec2 slope=texture(uSedimentNormal,st).rg*2.-1.;
  float coarse=texture(uSedimentRough,st).r;
  float exposed=access*smoothstep(.26,.78,n.y);
  float amount=shore*exposed*(1.-.92*rock)*(1.-smoothstep(55.,81.,depth));
  if(vMat==0) {
    color=mix(color,sqrt(chips)*vec3(1.,1.09,1.17),amount*.96);
    vec3 bump=vec3(slope.x-.354*slope.y,0.,-.354*slope.x-slope.y);
    n=normalize(n+amount*.89*(bump-n*dot(n,bump)));
    gloss=mix(gloss,.11*(1.-coarse),amount);
  }
  if(uCoast>0. && range<22.) {
    float worn=cold*smoothstep(.51,.68,uZone.x)*(1.-smoothstep(11.,22.,range))*rock;
    vec3 shelf=outcrop(p,n,coarse,worn);
    color=mix(color,sqrt(shelf)*(.99+.72*color),worn*.76);
    gloss=mix(gloss,.11*(1.-coarse),worn);
  }
  return color;
}
`
