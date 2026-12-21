import { abyss } from './abyss.ts'
import { ridges } from './bedforms.ts'
import { coastalRock, rubble } from './coast.ts'

// Slopes, erosion and plants share world coordinates with the bed.
// Each spatial frequency closes at the floating-origin seam.
export const substrate=`
${ridges}
${coastalRock}
${rubble}
uniform int uStems;
uniform vec4 uBurrows[4];

// Soft tissue displaces a lip of silt around the buried peduncle.
// Height and shading follow the actual bed slope, including at tile edges.
vec2 disturbed(float grain) {
  vec2 shape=vec2(0.);
  for(int i=0;i<uStems;i++){
    vec4 stem=uBurrows[i];
    vec3 d=(vPoint-stem.xyz)*stem.w;
    float r=length(d.xz)*(1.+.214*(grain-.5));
    float fade=(1.-smoothstep(.11,.24,abs(d.y)))*(1.-smoothstep(3.5,6.,length(stem.xyz)*stem.w));
    float hollow=1.-smoothstep(.029,.082,r);
    float edge=smoothstep(.028,.064,r)*(1.-smoothstep(.072,.147,r));
    shape+=fade*vec2((edge*(.0021+.004*grain)-.0061*hollow)/stem.w,hollow*.451+edge*(.207-.42*grain));
  }
  return shape;
}

vec4 strata(vec3 p, vec3 w) {
  return texture(uAtlas,p.zy)*w.x + texture(uAtlas,p.xz)*w.y + texture(uAtlas,p.xy)*w.z;
}

// The derivatives of the height field supply a tangent-space perturbation
// on any shell, including steep overhangs and the undersides of ledges.
vec3 reliefNormal(vec3 dx,vec3 dy,vec3 n,vec2 slope) {
  vec3 a=cross(dy,n),b=cross(n,dx);
  float area=dot(dx,a);
  vec3 grad=a*slope.x+b*slope.y;
  grad*=sign(area)/max(abs(area),.00000013);
  return normalize(n-grad*min(1.,1.42*inversesqrt(.001+dot(grad,grad))));
}

vec2 slopeOf(float h) {return vec2(dFdx(h),dFdy(h));}
vec3 carved(vec3 p,vec3 n,float height) {
  return reliefNormal(dFdx(p),dFdy(p),n,slopeOf(height));
}

// Metre-scale faces share shell fragments with the loose rubble. Keep
// chip normals in their world planes even along an undercut or a corner.
vec3 weathered(vec3 p,vec3 w,inout vec3 n,inout float gloss,vec3 color,float size,float weight,vec3 dx,vec3 dy) {
  if(uSediment<=0. || weight<=0. || length(vPoint)>21.) return color;
  float blend=weight*uSediment*(1.-smoothstep(10.,21.,length(vPoint)));
  vec3 bump;
  float rough;
  vec3 grain=sqrt(rockField(uSedimentColor,uSedimentRelief,p*size,w,dx*size,dy*size,bump,rough));
  n=normalize(n+blend*(bump-n*dot(n,bump))*1.32);
  gloss=mix(gloss,.145*(1.-rough),blend);
  vec3 worn=grain*vec3(1.,1.028,1.093);
  return mix(color,worn*(.423+.941*color),blend);
}

// Pale coralline deposits follow the existing stone grain and acquire
// the same shell colour and relief as the adjacent sand. No extra maps.
vec3 carbonate(vec3 p, inout vec3 n, inout float gloss) {
  vec3 w=n*n;
  w*=w;
  w/=max(dot(w,vec3(1.)),.001);
  vec4 a=strata(p*cycles(1.63),w);
  vec4 b=strata(p*cycles(4.729)+.107*a.grr,w);
  float sediment=smoothstep(.37,.78,.54*a.g+.27*a.r+.19*b.r+.19*n.y);
  float colony=smoothstep(.428,.641,.66*a.r+.219*b.g+.122*b.a);
  float pits=smoothstep(.557,.844,.47*a.g+.53*b.g);
  float stain=smoothstep(.546,.74,.41*a.r+.314*a.g+.276*b.g);
  vec3 reef=mix(vec3(.408,.433,.293),vec3(.946,.421,.371),colony);
  vec3 c=mix(reef,vColor,sediment*.613+.17);
  float relief=.018*a.r+.013*a.g+.0031*b.r+.000174*b.a-.0054*pits;
  n=carved(p,n,relief);
  gloss=.039;
  c*=.632+.467*b.g+.135*b.a-.075*pits-.263*stain;
  return weathered(p,w,n,gloss,c,cycles(1.36),.84,dFdx(vPoint),dFdy(vPoint));
}

// Keep fine broken faces attached to the same metre-scale field as
// their base. The pore relief is much smaller than the host stone's.
vec3 grit(vec3 p,inout vec3 n,inout float gloss) {
  vec3 facet=cross(dFdx(vPoint),dFdy(vPoint));
  facet*=inversesqrt(max(dot(facet,facet),1e-19));
  if(dot(facet,n)<0.) facet=-facet;
  n=normalize(mix(n,facet,.266));
  vec3 w=n*n;
  w*=w;
  w/=max(dot(w,vec3(1.)),.001);
  vec4 a=strata(p*cycles(1.74),w);
  vec4 b=strata(p*cycles(6.529)+.021*a.rgr,w);
  vec4 s=strata(p*cycles(15.197)+.036*b.gar,w);
  float pore=smoothstep(.586,.735,.399*s.r+.47*a.a+.131*b.g);
  float grains=smoothstep(.395,.716,.421*s.g+.376*a.a+.203*b.r);
  float relief=.00389*a.g+.00147*b.r+.00081*b.a+.00051*s.r-.000691*pore+.001014*a.a;
  n=carved(p,n,relief);
  gloss=mix(.014,.078,grains)*(1.-.71*pore);
  vec3 c=vColor*(.516+.488*a.r+.439*b.r+.581*(s.g-.5)+.426*(a.a-.5)-.47*pore);
  float fines=smoothstep(.47,.82,.478*a.g+.21*b.r+.197*s.a+.193*n.y);
  return mix(c,vec3(.628,.563,.466),.416*fines);
}

// Warm shallow ledges acquire a fine crust over the older bedding.
// These slopes are independent of the water depth and streaming blend.
vec4 coralline(vec3 p,vec3 weights,vec4 b,vec4 c,float cover,vec3 mineral) {
  vec4 shellgrit=strata(p*cycles(7.29)+.027*c.rgr,weights);
  vec4 scale=strata(p*cycles(12.11)+.029*shellgrit.ggr,weights);
  float mixGrain=.44*c.g+.33*shellgrit.r+.23*scale.a;
  float wick=.36*cover+.319*b.g+.152*shellgrit.g+.169*scale.r;
  float coat=smoothstep(.529,.583,wick);
  float lipline=coat*(1.-smoothstep(.562,.59,wick));
  float hollow=1.-smoothstep(.301,.421,mixGrain);
  float ledge=smoothstep(.525,.681,.57*shellgrit.g+.37*scale.r+.187*c.g);
  float white=clamp(.542*lipline+.196*ledge,0.,1.);
  vec3 crust=mix(vec3(.344,.091,.137),vec3(.806,.346,.421),shellgrit.g+.281*c.r);
  mineral=mix(mineral,crust,.596*coat);
  mineral=mix(mineral,vec3(.948,.847,.733),white);
  mineral*=.691+.376*scale.g+.278*shellgrit.a-.504*hollow;
  float relief=.00215*coat+.00106*lipline-.00371*hollow+.0027*shellgrit.g+.00143*scale.a+.00171*ledge;
  return vec4(mineral,relief);
}

vec3 limestone(vec3 p,vec3 weights,vec3 n,vec4 a,vec4 b,vec4 c,float reef,out vec2 relief) {
  // Warm limestone, iron-stained partings, exposed chalk and crustose
  // algae. A sloping bed catches sediment on the upward faces.
  float grain=.52*b.r+.384*c.g+.096*c.r;
  float pits=smoothstep(.56,.81,grain+.18*(a.g-.53));
  float lip=smoothstep(.44,.62,grain)*(1.-pits);
  float band=abs(fract(p.y*1.93+.74*a.g+.61*b.r+.215*c.r+.11*sin(p.x*wave(.47)))-.5);
  float seam=smoothstep(.374,.499,band);
  float exposed=smoothstep(.23,.81,a.r*.63+b.g*.36+.113*c.r);
  vec3 mineral=mix(vec3(.207,.17,.169),vec3(.81,.68,.52),exposed);
  float cover=.59*a.g+.35*b.g+.19*c.r+.132*(c.a-.54);
  float wine=smoothstep(.576,.701,cover+.12*(b.r-.45));
  vec3 algae=mix(vec3(.248,.078,.119),vec3(.846,.396,.403),smoothstep(.35,.78,c.r*.68+b.r*.32));
  mineral=mix(mineral,algae,wine*.9);
  vec3 moss=mix(vec3(.126,.204,.126),vec3(.521,.536,.219),b.r+.21*(c.g-.5));
  mineral=mix(mineral,moss,smoothstep(.49,.69,a.r*.37+b.g*.47+c.g*.25)*sat(.49+.75*n.y));
  mineral*=.536+.38*c.g+.32*c.a+.21*lip-.158*seam-.39*pits;
  mineral+=vec3(.133,.122,.102)*smoothstep(.72,.93,n.y+.51*(b.g-.5))*(1.-wine);
  float depthField=.064*a.g+.042*b.r+.023*b.g+.019*c.r+.007*c.g
    -.018*pits+.004*lip-.009*seam+.00024*c.a;
  relief=slopeOf(depthField);
  if(reef>0.) {
    vec4 skin=coralline(p,weights,b,c,cover,mineral);
    float under=.019*a.g+.009*b.r+.012*b.g+.007*c.r+.006*c.g
      -.007*pits+.002*lip-.004*seam+.00024*c.a;
    relief=mix(relief,slopeOf(under+skin.a),reef);
    mineral=mix(mineral,skin.rgb,reef);
  }
  return mineral;
}

${abyss}
// Crushed limestone and broken shell at hand distance. Keep the small
// projections near the eye across a floating-origin wrap. Derivatives
// come from the unsplit surface, before any material or distance test.
vec3 shoreGrain(vec3 color,inout vec3 n,inout float gloss,vec3 w,vec3 dx,vec3 dy,
                float rock,vec4 b,vec4 c) {
  if(max(uSediment,uShore)<=0.) return color;
  float reach=(1.-smoothstep(.84,3.32,length(vPoint)))
    *(1.-smoothstep(23.,41.,depth-vPoint.y))*(1.-smoothstep(.21,.46,uZone.x));
  if(reach<=0.) return color;
  vec3 base=floor(uEye/32.+.5)*32.;
  vec3 p=vPoint+(uEye-base);
  float chips=reach*rock*uSediment;
  if(chips>0.) {
    float f=cycles(2.932);
    vec3 q=p*f+fract(base*f)+.269*b.grr+.016*c.rgr;
    vec3 bump;
    float rough;
    // A fractured edge also has a finite width. Bound the highest
    // mineral frequency at the nearest valid eye.
    float footprint=max(dot(dx,dx),dot(dy,dy));
    float span=f*sqrt(1.31+.0011*.0011/max(footprint,1.e-10));
    vec3 tint=rockField(uSedimentColor,uSedimentRelief,q,w,dx*span,dy*span,bump,rough);
    float grain=sqrt(dot(tint,vec3(.285,.546,.169)));
    float pore=1.-smoothstep(.267,.454,grain);
    float fleck=smoothstep(.59,.79,grain);
    color*=1.+chips*clamp((grain-.506)*1.17-.19*pore,-.57,.42);
    color+=chips*.077*fleck*vec3(1.,.91,.82);
    n=normalize(n+1.36*chips*(bump-n*dot(bump,n)));
    gloss=mix(gloss,.149*(1.-rough),chips);
  }
  // Follow the same fragments as the fine band in lagoon(). Lift
  // only the narrow ridges that the current pixel can still resolve.
  float shell=reach*(1.-rock)*uShore;
  if(shell>0.) {
    vec2 scale=cycles(vec2(1.14,1.692));
    mat2 plane=mat2(scale,vec2(-scale.y,scale.x));
    vec2 uv=plane*p.xz+fract(plane*base.xz)+.047*b.rg;
    vec2 du=plane*dx.xz,dv=plane*dy.xz;
    // Resolve the 1.4 to 4.6 mm band only while it spans pixels.
    float span=max(dot(du,du),dot(dv,dv));
    float texels=float(textureSize(uShoreColor,0).x);
    float wash=log2(.0046*texels*length(scale));
    float width=.0014*.0014*dot(scale,scale)+1.15*span;
    float lod=min(wash,.5*log2(width*texels*texels));
    vec3 grit=textureLod(uShoreColor,uv,lod).rgb;
    vec3 bed=textureLod(uShoreColor,uv,wash).rgb;
    color*=1.+shell*clamp((grit-bed)/(.196+bed),vec3(-.29),vec3(.31));
  }
  return color;
}
vec3 bottom(vec3 p,inout vec3 n,inout float gloss) {
  // Anchor projection to the triangle plane as well as the smooth
  // vertex field. Microrelief must not alter the choice of UV plane.
  vec3 dx=dFdx(vPoint),dy=dFdy(vPoint);
  vec3 facet=cross(dx,dy);
  float area=length(facet);
  facet/=max(area,3.16e-10);
  vec3 reference=n;
  float nearField=1.-smoothstep(6.,14.,length(vPoint));
  float warm=vMat==1?uShore*(1.-smoothstep(.27,.47,uZone.x))*(1.-smoothstep(20.,38.,depth)):0.;
  // The red encrusting layer continues down the edge of the shelf.
  // Use the existing field even beyond the range of the loose shore maps.
  float margin=vMat==1?smoothstep(17.,31.,depth)*(1.-smoothstep(54.,91.,depth))
    *(1.-smoothstep(.34,.71,uZone.x)):0.;
  float coat=warm+(1.-warm)*margin;
  float reef=coat*nearField;
  vec3 weights=mix(n*n,facet*facet,vMat==1?.473:0.);
  vec3 planes=(n*n+.078)*smoothstep(vec3(.015),vec3(.215),abs(facet));
  weights=mix(weights,mix(planes,n*n,.66*margin),reef);
  weights*=weights;
  weights/=max(dot(weights,vec3(1.)),.001);
  vec4 a=strata(p*cycles(.143),weights);
  vec4 b=strata(p*cycles(.633)+.12*a.rgr,weights);
  vec4 c=strata(p*cycles(2.387)+.032*b.ggr,weights);
  float rock=vMat==1?1.:smoothstep(.43,.82,vUv.y+.22*vUv.x+.56*a.g+.19*b.r-.193);

  // Limestone shoulders break into smaller platforms where currents
  // scour the last sand out of the gaps between old spurs.
  float bank=vMat==0?vColor.b:0.;
  float exposure=.424*a.r+.327*b.g+.237*c.r+.12*b.a;
  float series=bank*.862+.737*(exposure-.52)+.253*vUv.y;
  float crust=smoothstep(.441,.672,series)*smoothstep(.15,.54,bank);
  rock=max(rock,crust);

  vec2 relief;
  float deep=smoothstep(57.,127.,-p.y);
  // Test the entire viewing range together so a depth boundary never
  // splits a derivative quad in either height field.
  vec3 mineral=crustAt(p,reference,a,b,c,relief);
  float radius=uFrame.z*2.2*length(vec3(1.,uScale));
  if(-uEye.y-radius<127.) {
    vec2 shallowSlope;
    vec3 chalk=limestone(p,weights,n,a,b,c,reef,shallowSlope);
    relief=mix(shallowSlope,relief,deep);
    mineral=mix(chalk,mineral,deep);
  }
  if(vMat==1) {
    gloss=.036;
    n=reliefNormal(dx,dy,n,relief);
    vec3 ledge=mineral*vColor*2.16;
    if(coat>0.) {
      ledge=mix(ledge,ledge*1.12+vec3(.036,.029,.015),warm);
      ledge=weathered(p,weights,n,gloss,ledge,cycles(1.054),.915*coat,dx,dy);
    }
    if(deep>0.) ledge=basalt(p,ledge,n,gloss,deep,dx,dy);
    return scree(p,ledge,n,gloss,a,b,c,1.);
  }

  // As a crest projects below a pixel, fade the short waves first.
  vec4 trains=waveTrains(p.xz);
  float ripple=waveform(trains);
  vec2 footprint=fwidth(trains.xy);
  float fine=1.-smoothstep(.41,1.82,mix(footprint.x,footprint.y,trains.z));
  float rake=reliefWeight(n.y,vUv.y,depth-vPoint.y);
  float bedload=smoothstep(.33,.72,a.g*.38+a.r*.62);
  float settled=smoothstep(47.,192.,-p.y);
  float mobile=mix(1.,.34,smoothstep(2.25,12.6,length(vPoint)));
  float sorted=fine*mobile*(.231+.769*rake)*(1.-.912*fragmentsAt(a,b,c)*(1.-smoothstep(13.,29.,length(vPoint))));
  float ridge=mix(.0062,.0118,bedload);
  float dunes=sorted*ridge*ripple*smoothstep(.604,.89,n.y)*(1.-.79*settled);
  float lee=sorted*rake*clamp(.39*trains.w-.59*ripple,-.17,1.);
  float fragments=smoothstep(.57,.83,c.r+.35*(b.g-.5));
  float shell=smoothstep(.53,.86,c.g+.38*(c.a-.5));
  float fines=clamp(.809+.12*b.a+.121*c.a+.094*b.r,.78,1.19);
  vec3 sand=mix(vec3(1.07,.89,.705),vec3(1.018,.982,.851),a.r+.135*c.g);
  sand*=fines*(.814+.132*b.g+.085*c.r+.087*bedload-.12*fragments+.021*ripple*sorted*rake);
  sand+=vec3(.12,.074,.044)*shell;
  float high=smoothstep(.51,1.1,ripple)*rake*sorted;
  float troughline=smoothstep(.39,.912,lee+.471*(c.g-.5));
  sand=mix(sand,vec3(.563,.548,.437),troughline*.214);
  sand*=1.+.054*high-.061*lee-.092*rake;
  // At depth quiet water leaves fines, detritus and isolated grains
  // on top of the coarser mobile bed.
  float openBed=smoothstep(.286,.751,a.g*.63+b.r*.37);
  float crests=smoothstep(.311,.662,b.g*.538+.343*a.r+.119*c.g);
  // Give the settled bed a low, broad relief under the fine grains.
  float wash=.048*a.g+.012*b.g+.011*crests+.007*openBed+.0016*c.r;
  vec3 silt=mix(vec3(.39,.349,.277),vec3(.726,.678,.568),.27*openBed+.163*crests+.416*a.g+.151*b.r);
  silt*=.79+.21*c.a+.163*b.a+.106*c.g-.167*fragments;
  sand=mix(sand,silt,settled);

  float grit=.00089*c.r+.00043*shell-.00082*fragments+.00036*(c.a+b.a);
  // Close grains already carry the slopes of the photographic maps.
  float mapped=uShore*(1.-smoothstep(22.,40.,depth-vPoint.y))
    *(1.-smoothstep(.18,.42,uZone.x))*(1.-smoothstep(.55,3.28,length(vPoint)));
  float sandy=dunes+settled*wash+grit*(1.-.622*mapped);
  vec2 root=uStems>0?disturbed(c.r):vec2(0.);
  // Blend slopes. Differentiating a blend of unrelated heights
  // adds a fictitious cliff wherever the material changes.
  vec2 slope=mix(slopeOf(sandy+root.x),relief,rock);
  n=reliefNormal(dx,dy,n,slope);
  gloss=mix(.015,.036,rock);
  vec3 color=mix(sand,mineral,rock);
  if(uSediment>0. && uZone.w>.001) {
    float shore=smoothstep(.06,.519,uZone.w)*(1.-smoothstep(34.,44.,depth));
    color=weathered(p,weights,n,gloss,color,cycles(1.37),shore*rock*.863,dx,dy);
  }
  if(crust>0.) {
    float salt=smoothstep(.483,.71,.46*a.g+.369*c.g+.221*b.a);
    float hollow=1.-smoothstep(.372,.541,.359*b.r+.214*c.r+.427*c.g);
    vec3 coat=mix(color,color*vec3(.685,1.184,.817),salt*.79);
    coat*=.939-.436*hollow+.189*(b.g-.464);
    color=mix(color,coat,crust);
    color=weathered(p,weights,n,gloss,color,cycles(.862),crust*.671,dx,dy);
  }
  if(uShore>0.) color=lagoon(p,color,n,gloss,a,b,rock,lee);
  color=shoreGrain(color,n,gloss,weights,dx,dy,rock,b,c);
  color=scree(p,color,n,gloss,a,b,c,rock);
  color=basalt(p,color,n,gloss,rock*deep,dx,dy);
  color=driftBed(p,color,n,gloss,a,b,c,deep*(1.-rock));
  // As the bed becomes edge-on a single pixel covers a long strip.
  // A height difference across that strip is a poor estimate of slope.
  float size=dot(dx,dx)+dot(dy,dy);
  float shape=area/max(size,1.e-12);
  float keep=mix(1.,smoothstep(.104,.341,shape),smoothstep(.00008,.00132,size));
  n=normalize(mix(reference,n,keep));
  return color*(1.-min(.88,root.y));
}
`
