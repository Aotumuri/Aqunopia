import { coastalRock, rubble } from './coast.ts'

// Slopes, erosion and plants share world coordinates with the bed.
// Each spatial frequency closes at the floating-origin seam.
export const substrate=`
${coastalRock}
${rubble}
vec4 strata(vec3 p, vec3 w) {
  return texture(uAtlas,p.zy)*w.x + texture(uAtlas,p.xz)*w.y + texture(uAtlas,p.xy)*w.z;
}

// The derivatives of the height field supply a tangent-space perturbation
// on any shell, including steep overhangs and the undersides of ledges.
vec3 carved(vec3 p,vec3 n,float height) {
  vec3 dx=dFdx(p),dy=dFdy(p);
  vec3 a=cross(dy,n),b=cross(n,dx);
  float area=dot(dx,a);
  vec3 grad=a*dFdx(height)+b*dFdy(height);
  grad*=sign(area)/max(abs(area),.00000013);
  return normalize(n-grad*min(1.,1.42*inversesqrt(.001+dot(grad,grad))));
}

vec3 bottom(vec3 p,inout vec3 n,inout float gloss) {
  vec3 weights=n*n;
  weights*=weights;
  weights/=max(dot(weights,vec3(1.)),.001);
  vec4 a=strata(p*cycles(.143),weights);
  vec4 b=strata(p*cycles(.633)+.12*a.rgr,weights);
  vec4 c=strata(p*cycles(2.387)+.032*b.ggr,weights);
  float rock=vMat==1?1.:smoothstep(.43,.82,vUv.y+.22*vUv.x+.56*a.g+.19*b.r-.193);

  // Crossing pulses of bedload. Let the trailing fronts break into
  // shorter ridges, and fall away on the shoulders of the channel.
  float shear=p.x*wave(3.2)-p.z*wave(2.78)+.83*sin(p.x*wave(1.73)+a.g*4.);
  float phase=p.x*wave(10.14)+p.z*wave(24.52)+.93*sin(shear)+6.3*a.g+1.41*b.r;
  float counter=p.x*wave(-4.86)+p.z*wave(32.15)+8.12*a.r+.63*b.g;
  float direction=smoothstep(.49,.715,a.g*.71+b.r*.29+.105*sin(shear));
  float swell=sin(phase)+.23*sin(2.*phase-1.18);
  float oblique=sin(counter)+.126*sin(2.*counter-.93);
  float ripple=mix(swell,oblique,direction);
  float bedload=smoothstep(.364,.696,a.g*.38+a.r*.62);
  float fine=1.-smoothstep(.32,2.58,max(fwidth(phase),fwidth(counter)));
  float settled=smoothstep(47.,192.,depth);
  float sorted=fine*(1.-.912*fragmentsAt(a,b,c)*(1.-smoothstep(13.,29.,length(vPoint))));
  float ridge=.0022+.0064*bedload;
  float trough=smoothstep(.16,.69,.52*b.g+.48*a.r);
  float rake=smoothstep(.631,.944,n.y)*(.21+.79*trough);
  float dunes=sorted*ridge*ripple*rake*(1.-.79*settled);
  float fragments=smoothstep(.57,.83,c.r+.35*(b.g-.5));
  float shell=smoothstep(.53,.86,c.g+.38*(c.a-.5));
  float fines=clamp(.809+.12*b.a+.121*c.a+.094*b.r,.78,1.19);
  vec3 sand=mix(vec3(1.07,.89,.705),vec3(1.018,.982,.851),a.r+.135*c.g);
  sand*=fines*(.814+.132*b.g+.085*c.r+.087*bedload-.12*fragments+.021*ripple*sorted*rake);
  sand+=vec3(.12,.074,.044)*shell;
  // At depth quiet water leaves fines, detritus and isolated grains
  // on top of the coarser mobile bed.
  vec3 silt=mix(vec3(.344,.301,.239),vec3(.794,.709,.573),.61*a.g+.39*b.r);
  silt*=.751+.239*c.a+.216*b.a+.129*c.g-.289*fragments;
  sand=mix(sand,silt,settled);

  // Warm limestone, iron-stained partings, exposed chalk and crustose
  // algae. A sloping bed catches sediment on the upward faces.
  float grain=.52*b.r+.29*c.g+.19*c.a;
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
    -.029*pits+.006*lip-.012*seam+.00093*c.a;
  float sandy=dunes+.00089*c.r+.00043*shell-.00082*fragments+.00036*(c.a+b.a);
  n=carved(p,n,mix(sandy,depthField,rock));
  gloss=mix(.015,.036,rock);
  vec3 color=mix(sand,mineral*(vMat==1?vColor*2.16:vec3(1.)),rock);
  if(vMat==0 && uShore>0.) color=lagoon(p,color,n,gloss,a,b,rock);
  return scree(p,color,n,gloss,a,b,c,rock);
}
`
