// Dark fissured basalt, a paler dusting on the upper steps and finer
// sediment on gently sloping ground. All strata use the same world
// projections as the shelf so that the crust can cross a mesh edge.
export const abyss=`
vec3 crustAt(vec3 p,vec3 n,vec4 a,vec4 b,vec4 c,out vec2 relief) {
  float m=.34*a.r+.249*b.g+.257*c.r+.154*c.g;
  float scale=smoothstep(.367,.621,m);
  float pits=1.-smoothstep(.24,.49,.163*b.g+.476*c.g+.259*c.r+.102*c.a);
  float iron=smoothstep(.565,.681,.41*a.r+.25*b.r+.23*c.r+.109*c.a+.061*float(vMat==0)*vColor.g);
  float band=p.y*3.37+.82*a.g+.434*b.g+.097*c.g;
  float abrasion=1.-smoothstep(.026,.123,abs(fract(band)-.5));
  float parting=abrasion*smoothstep(.31,.615,.69*b.r+.41*c.g);
  float exposure=smoothstep(.244,.942,n.y+.37*(m-.532));
  vec3 face=mix(vec3(.141,.157,.161),vec3(.417,.413,.376),scale);
  vec3 ferric=mix(vec3(.286,.194,.082),vec3(.577,.341,.137),c.g);
  face=mix(face,ferric,iron*.812);
  vec3 fines=mix(vec3(.42,.411,.338),vec3(.743,.692,.592),scale);
  float cover=smoothstep(.307,.666,.522*b.r+.253*a.g+.236*c.r)*exposure;
  vec3 color=mix(face,fines,cover*.72);
  float pores=.627+.531*c.a+.177*b.r-.317*parting-.427*pits;
  float bump=.051*a.r+.023*b.g+.012*b.r+.012*c.r+.006*c.g
    +.0011*c.a-.0094*parting-.0071*pits;
  relief=slopeOf(bump);
  return color*pores;
}

vec3 basalt(vec3 p,vec3 color,inout vec3 n,inout float gloss,float stone,vec3 dx,vec3 dy) {
  float close=1.-smoothstep(8.,21.,length(vPoint));
  float weight=stone*close*uCoast;
  if(weight<=0.) return color;
  float rough=.81;
  float f=cycles(.421);
  vec3 rock=outcropGrad(p*f,n,rough,.981*weight,dx*f,dy*f);
  float value=dot(rock,vec3(.321,.517,.162));
  float pores=clamp(.36+7.56*value,.368,1.94);
  color*=mix(1.,pores,weight);
  gloss=mix(gloss,.127*(1.-rough),weight);
  return color;
}

// Keep the coarsest fragments along the broken edge. A finer transverse
// layer picks out sediment transported between neighbouring heaps.
vec3 driftBed(vec3 p,vec3 color,inout vec3 n,inout float gloss,vec4 a,vec4 b,vec4 c,float strength) {
  float d=length(vPoint);
  float wash=.36*a.g+.32*b.g+.206*c.r+.235*vUv.x;
  float coarse=smoothstep(.472,.832,wash+.211*vColor.r+.196*vColor.g);
  vec3 glass=vec3(.243,.258,.249);
  vec3 silt=mix(vec3(.678,.674,.632),vec3(.744,.648,.503),vColor.g);
  vec3 grog=mix(silt,glass,coarse*.943);
  float mixBed=.593+.32*coarse;
  color=mix(color,grog*(.664+.578*color),strength*mixBed);

  vec2 st=p.xz*cycles(.572)+vec2(-p.z,p.x)*cycles(.281)+.067*a.rg;
  vec2 fine=p.xz*cycles(1.412)+vec2(p.z,-p.x)*cycles(1.214)+.09*b.rg;
  vec2 dx=dFdx(st),dy=dFdy(st),fx=dFdx(fine),fy=dFdy(fine);
  float weight=strength*uCoast*(1.-smoothstep(7.,17.,d));
  if(weight<=0.) return color;
  vec3 matrix=rockSample(uCoastColor,st,dx,dy);
  vec3 slope=rockSample(uCoastRelief,st,dx,dy);
  vec2 s=slope.rg*2.-1.;
  vec3 tilt=vec3(.898*s.x-.44*s.y,0.,-.44*s.x-.898*s.y);
  float local=weight*(.297+.777*coarse);
  n=normalize(n+local*1.21*(tilt-n*dot(tilt,n)));
  gloss=mix(gloss,.129*(1.-slope.b),local);
  float grain=clamp(.406+dot(matrix,vec3(2.537,3.26,2.647)),.418,1.636);
  color*=mix(1.,grain,weight*mixBed);
  float close=weight*(1.-smoothstep(.77,4.27,d));
  if(close>0.) {
    vec3 grains=rockSample(uCoastColor,fine,fx*1.21,fy*1.21);
    vec2 g=rockSample(uCoastRelief,fine,fx*1.24,fy*1.24).rg*2.-1.;
    vec3 ripple=vec3(.76*g.x+.65*g.y,0.,.65*g.x-.76*g.y);
    n=normalize(n+close*.569*(ripple-n*dot(ripple,n)));
    color*=mix(vec3(1.),clamp(.39+grains*9.483,vec3(.37),vec3(1.491)),close*.731);
  }
  return color;
}
`
