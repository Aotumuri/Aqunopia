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

// Fine shell hash and dark grains between the larger clasts. The
// rotated cell basis repeats at the same origin as the coast maps.
// Mask a grain before it becomes too small to resolve a light side.
vec4 flecks(vec2 pos,float sorting,float silt,float footprint) {
  if(footprint>.269) return vec4(0.);
  highp uvec2 grid=uvec2(mod(floor(pos),4096.));
  highp uint packedCell=grid.y*4096u+grid.x;
  highp uvec3 word=packedCell*uvec3(2436522199u,2152599793u,3258336317u);
  word^=word>>13u;
  word*=uvec3(2899101953u,1827878417u,3377962739u);
  vec3 r=vec3(word>>16u)*(1./65536.);
  vec2 q=fract(pos)-.5-.373*(r.xy-.5);
  float size=.037+.145*r.z*r.z;
  vec2 side=vec2(cos(17.*r.y),sin(17.*r.y));
  vec2 p=mat2(side,-side.y,side.x)*q;
  p.y*=1.2+.741*r.x;
  float radius=length(p)*(1.+.153*sin(27.*p.x+r.y)+.089*cos(31.*p.y+r.x));
  float cover=1.-smoothstep(.54*size,1.473*size,footprint);
  float body=1.-smoothstep(.47*size,size+.382*footprint,radius);
  float shade=1.-smoothstep(.71*size,1.36*size+.43*footprint,radius);
  float amount=cover*smoothstep(.277,.886,sorting+.496*r.x);
  float chalk=smoothstep(.746,.84,r.y+.16*silt);
  float value=body*mix(-.321,.823,chalk)-.169*shade;
  return vec4(q*body/max(.01,size),value,body)*amount;
}

// Keep the coarsest fragments along the broken edge. A finer transverse
// layer picks out sediment transported between neighbouring heaps.
vec3 driftBed(vec3 p,vec3 color,inout vec3 n,inout float gloss,vec4 a,vec4 b,vec4 c,float strength) {
  float d=length(vPoint);
  float wash=.36*a.g+.32*b.g+.206*c.r+.235*vUv.x;
  float coarse=smoothstep(.472,.832,wash+.211*vColor.r+.196*vColor.g);
  vec3 glass=vec3(.34,.356,.347);
  vec3 silt=mix(vec3(.728,.714,.658),vec3(.767,.706,.592),vColor.g);
  vec3 grog=mix(silt,glass,coarse*.943);
  float mixBed=.593+.32*coarse;
  color=mix(color,grog*(.664+.578*color),strength*mixBed);

  vec2 st=p.xz*cycles(.572)+vec2(-p.z,p.x)*cycles(.281)+.067*a.rg;
  vec2 fine=p.xz*cycles(1.412)+vec2(p.z,-p.x)*cycles(1.214)+.09*b.rg;
  vec2 pan=p.xz*cycles(17.349)+vec2(-p.z,p.x)*cycles(6.124);
  vec2 spread=vec2(p.x+p.z,p.z-p.x)*cycles(22.892);
  float size=length(fwidth(pan)),width=length(fwidth(spread));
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
    color*=mix(vec3(1.),clamp(.39+grains*9.483,vec3(.37),vec3(1.491)),close*.647);
    vec4 sand=flecks(pan,coarse+.257*a.g,1.-coarse,size);
    vec4 fragments=flecks(spread,.317*b.r+.586*a.g,.341,width);
    vec2 chip=vec2(.943*sand.x+.333*sand.y,.943*sand.y-.333*sand.x);
    chip+=.553*vec2(fragments.x-fragments.y,fragments.x+fragments.y);
    vec3 face=vec3(chip.x,0.,chip.y);
    n=normalize(n+close*.864*(face-n*dot(face,n)));
    color*=1.+close*clamp(sand.z+.91*fragments.z,-.87,.917);
    gloss+=close*.033*(sand.w+fragments.w);
  }
  return color;
}

// Basalt fragments and concretions share a thin ferrous outer rind.
// The upper face retains fines. The chipped edges stay much darker.
vec3 concretion(vec3 p,inout vec3 n,inout float gloss) {
  vec3 w=n*n;
  w*=w;
  w/=max(.001,dot(w,vec3(1.)));
  vec4 chips=strata(p*cycles(4.62),w);
  vec4 coat=strata(p*cycles(10.69)+.063*chips.rga,w);
  vec4 grain=strata(p*cycles(24.31)+.087*coat.gra,w);
  float pore=1.-smoothstep(.311,.477,.431*coat.g+.347*grain.r+.222*chips.a);
  float grit=.617+.593*grain.a+.477*chips.g+.817*(coat.r-.51)-.557*pore;
  float oxide=smoothstep(.513,.719,.519*chips.g+.341*grain.r+.141*coat.g);
  float fines=smoothstep(.53,.817,.47*coat.g+.24*grain.g+.239*n.y);
  vec3 face=mix(vColor,vColor*vec3(1.493,.935,.561),oxide);
  vec3 tint=mix(face,vec3(.591,.554,.475),fines*.584);
  n=carved(p,n,.0038*chips.g+.00173*coat.r+.000517*grain.r+.00037*grain.a-.0012*pore);
  gloss=.025+.073*grain.g-.021*pore;
  float rough=.83;
  float load=(1.-smoothstep(1.71,4.8,length(vPoint)))*uCoast;
  float f=cycles(2.31);
  vec3 dx=dFdx(vPoint)*f,dy=dFdy(vPoint)*f;
  if(load<=0.) return tint*grit;
  vec3 speck=outcropGrad(p*f,n,rough,.85*load,dx,dy);
  float matrix=dot(speck,vec3(.282,.512,.206));
  return tint*grit*mix(1.,clamp(.327+7.916*matrix,.376,1.624),load);
}
`
