// Water travels down a wall but settles on a ledge. Keep the mineral
// fronts on the same piece of ground across levels of detail and turns.
// RG contain smooth octaves and alpha holds uncorrelated small grains.
export const finish=`
// Keep the fractional part of each tile near the camera. Adding the
// entire eye first loses the millimetre relief near a coordinate wrap.
vec3 coating(inout vec3 n,inout float gloss) {
  vec3 base=floor(uEye/32.+.5)*32.;
  vec3 p=vPoint+(uEye-base);
  vec3 w=n*n;
  w*=w;
  w/=max(.001,dot(w,vec3(1.)));
  float broad=cycles(.069),mediumScale=cycles(.427),fine=cycles(2.843);
  vec2 drain=cycles(vec2(.856,.082));
  vec2 ledge=p.xz+vec2(p.y,-p.y);
  vec2 anchor=base.xz+vec2(base.y,-base.y);
  vec4 drift=texture(uAtlas,ledge*broad+fract(anchor*broad));
  vec2 vertical=vec2(p.x-p.z,p.y)+.124*drift.rg;
  vec2 channel=vec2(base.x-base.z,base.y);
  vec4 film=texture(uAtlas,vertical*drain+fract(channel*drain));
  vec3 path=p+.19*(drift.gra-.5)+.037*(film.gra-.5);
  vec4 field=strata(path*mediumScale+fract(base*mediumScale),w);
  vec3 pore=p+.072*drift.rgr+.024*field.grg;
  vec4 grit=strata(pore*fine+fract(base*fine),w);

  float flow=mix(film.r,drift.g,smoothstep(.32,.92,abs(n.y)));
  float stain=.44*field.g+.29*drift.r+.27*flow;
  float chalk=.43*field.r+.26*flow+.21*grit.g+.1*field.a;
  float edge=smoothstep(.505,.647,stain+.12*(grit.r-.5));
  float core=smoothstep(.568,.673,stain+.19*(grit.g-.5));
  float salt=smoothstep(.53,.69,chalk+.083*smoothstep(.127,.91,n.y));
  float pits=smoothstep(.65,.79,.49*grit.r+.27*field.g+.24*grit.a);
  bool alloy=vMat==11;
  bool fired=vMat==10;
  vec3 c=vColor;
  float shelf=smoothstep(.44,.963,n.y);
  float wash=(fired?.498:.29)*shelf;
  float copper=alloy?smoothstep(.099,.37,c.r-c.b):0.;
  vec3 oxide=mix(vec3(.211,.078,.033),vec3(.045,.205,.162),copper);
  vec3 line=mix(vec3(.254,.147,.058),oxide,alloy?.77:.18);
  if(alloy) {
    float scaling=smoothstep(.468,.625,.25*film.g+.41*grit.g+.34*field.r);
    float speckle=.19+.68*smoothstep(.265,.618,grit.a);
    float leach=scaling*speckle*max(.12,copper);
    c=mix(c*(1.-copper*(.49-.37*c)),oxide,.818*leach);
    salt=max(salt,leach*.73);
  }
  vec3 growth=alloy?oxide:vec3(.061,.113,.079);
  vec3 silt=mix(vec3(.193,.176,.118),vec3(.629,.622,.508),.68*grit.g+.32*grit.a);
  c*=.49+.335*field.g+.31*flow+.243*grit.a+.097*drift.g;
  c=mix(c,line,edge*(1.-core)*.488*(1.-wash));
  c=mix(c,growth,core*(fired?.588:.789)*(1.-wash));
  c=mix(c,silt,salt*(.394+.36*shelf)*(1.-wash));
  c*=(1.-.448*pits)*(1.+.094*wash);

  float skin=max(salt,edge);
  float relief=.00173*grit.g+.00061*grit.a+.00366*salt+.00214*core-.00252*pits;
  n=carved(vPoint,n,relief*mix(fired?.36:.62,1.,skin));
  gloss=mix(alloy?.433:fired?.184:.068,.038,skin);
  return c;
}

// Approximate the rough interface under the inspection light. The
// finite source places a floor on the GGX width. Multiply the return by
// incidence and let the copper colour vanish under a dielectric crust.
vec3 lampReturn(vec3 n,vec3 dir,vec3 source,float gloss,vec3 base) {
  float nl=max(.0,dot(n,source));
  float nv=max(.0,-dot(n,dir));
  vec3 h=source-dir;
  h*=inversesqrt(max(1.e-6,dot(h,h)));
  float nh=sat(dot(n,h));
  float vh=sat(-dot(dir,h));
  float a=.471-.73*gloss;
  float a2=a*a;
  float width=1.+nh*nh*(a2-1.);
  float distribution=a2/(3.141593*width*width);
  float masking=.5/max(.0001,nv*mix(nl,1.,a)+nl*mix(nv,1.,a));
  vec3 f0=vec3(.014+.117*gloss);
  if(vMat==11) f0=mix(f0,.691*base,smoothstep(.061,.424,gloss));
  vec3 fresnel=mix(f0,vec3(1.),pow(1.-vh,5.));
  return fresnel*distribution*masking*nl;
}
`
