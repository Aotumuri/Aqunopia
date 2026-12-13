// Direction from inside the water. Intersect the displaced boundary twice,
// then exchange the reflected and transmitted hemispheres by their Fresnel
// weights. The external horizon occupies only the refracted sky window.
export const boundary=`
uniform sampler2D uMirror;
uniform highp int uMirrored;
uniform mat4 uReflection;
uniform vec3 uShift;
vec3 waveSample(vec2 p) {
  if(uFocused>0) {
    vec3 w=texture(uWaves,p*(1./16.),-.75).rgb-.5;
    return vec3(w.xy,w.z/1.4)*(1.-smoothstep(51.,65.,depth));
  }
  vec2 drift=vec2(.012,-.007)*t;
  vec2 s=texture(uAtlas,p*cycles(vec2(.046,.081))+drift).rg-.5;
  return vec3(s*.65,0.);
}

vec3 waterline(vec3 dir, float level, vec3 water) {
  vec2 hit=uEye.xz+dir.xz*level;
  vec3 wave=waveSample(hit);
  float plane=level+wave.z/max(.12,dir.y);
  hit=uEye.xz+dir.xz*plane;
  wave=waveSample(hit);
  vec2 drift=vec2(t*.043,-t*.019);
  vec2 cap=texture(uAtlas,hit*cycles(vec2(.291,.961))+drift+wave.xy*.067).rg-.5;
  vec2 tiny=texture(uAtlas,hit.yx*cycles(vec2(1.62,.47))-drift*1.6).gr-.5;
  vec2 slope=wave.xy*(1.+.225*clearDay())+.27*cap+.152*tiny;
  vec3 normal=normalize(vec3(-slope.x,1.,-slope.y));
  float cosI=clamp(dot(dir,normal),.001,1.);
  float eta=1.333;
  float disc=1.-eta*eta*(1.-cosI*cosI);
  float aa=clamp(fwidth(disc)*.33,.004,.095);
  float cosT=sqrt(max(0.,disc));
  vec3 exitDir=normalize(dir*eta+normal*(cosT-eta*cosI));
  float rs=(eta*cosI-cosT)/(eta*cosI+cosT);
  float rp=(cosI-eta*cosT)/(cosI+eta*cosT);
  float skyWeight=(1.-.5*(rs*rs+rp*rp))*smoothstep(-aa,aa,disc);

  vec3 bounce=reflect(dir,normal);
  float roll=smoothstep(-.38,.68,-bounce.y);
  float horizon=smoothstep(.09,.73,-bounce.y);
  vec2 bedUV=hit+bounce.xz*(8./max(.16,-bounce.y));
  float bank=texture(uAtlas,bedUV*cycles(.0046)).r;
  vec3 deep=mix(vec3(.003,.038,.121),vec3(.012,.208,.336),roll);
  vec3 reflected=mix(deep,vec3(.042,.418,.415)*(.26+1.31*bank),horizon);
  reflected*=.55+.63*roll+.47*wave.z;
  // Restricted direct light under the canopy and a bank of downwelling
  // blue between shoots. Near-grazing reflection retains a cool glint.
  reflected=mix(reflected,vec3(.021,.047,.084)+
    vec3(.134,.261,.347)*horizon*(.57+.66*bank),uZone.w);
  if(uMirrored>0) {
    // The top of a forest intercepts the reflected ray much earlier
    // than a bare bank. A long extension exaggerates the wave slopes
    // on leaves that nearly touch their own reflections.
    float distanceBelow=mix(8.,.584,uZone.w);
    vec3 hitPoint=dir*plane+bounce*(distanceBelow/max(.3,-bounce.y));
    vec4 projected=uReflection*vec4(hitPoint+uShift,1.);
    float facing=projected.w;
    vec2 sampleUV=projected.xy/max(.01,facing);
    vec2 coord=sampleUV*.5+.5;
    float aperture=1.61*uZone.w;
    vec2 dx=dFdx(coord)*aperture;
    vec2 dy=dFdy(coord)*aperture;
    if(skyWeight<.999) {
      float edge=1.-smoothstep(.73,.997,max(abs(sampleUV.x),abs(sampleUV.y)));
      float texels=max(length(dx),length(dy))*304.;
      float lod=.5*log2(1.+3.2*uZone.w+texels*texels);
      vec4 local=textureLod(uMirror,coord,lod);
      vec3 radiance=local.rgb/mix(1.,max(.197,local.a),uZone.w);
      reflected=mix(reflected,radiance,local.a*edge*step(.2,facing)*.86*(1.-smoothstep(11.,18.,depth)));
    }
  }
  vec3 reflectedSky=mix(vec3(.012,.064,.121),vec3(.178,.289,.339),horizon);
  float gleam=smoothstep(.26,.86,-bounce.y);
  float crest=smoothstep(.021,.36,dot(-slope,uSun.xz));
  reflected=mix(reflected,reflectedSky,clearDay()*.228);
  reflected+=clearDay()*gleam*crest*vec3(.347,.412,.427);
  reflected+=vec3(.029,.171,.204)*smoothstep(.36,.96,abs(slope.x*2.+slope.y));
  vec3 noon=mix(vec3(.781,.994,1.26),vec3(.124,.537,1.02),sqrt(sat(exitDir.y)));
  float alignment=max(0.,dot(exitDir,uIncident));
  float spread=pow(alignment,20.);
  float spot=pow(alignment,540.);
  float disk=1.-smoothstep(.00014,.00058,1.-alignment);
  vec3 sky=noon+vec3(.98,.93,.67)*spread+vec3(1.,.98,.89)*(2.4*spot+7.2*disk);
  float toward=pow(max(dot(dir,uSun),0.),34.);
  vec3 tint=mix(vec3(1.),vec3(1.5,.74,.49),uSea.z);
  vec3 surface=mix(reflected,sky,skyWeight);
  surface*=tint*day*(1.-.64*uMoon.w)*mix(vec3(1.),vec3(1.101,1.026,.935),uZone.w);
  surface+=vec3(.041,.069,.137)*(1.-day)*(.37+.52*skyWeight+spot*(1.-uMoon.w));
  if(uLunar.w>.001) {
    // Patches of mechanically disturbed plankton follow the crests.
    // Coherent drift follows the water instead of camera translation.
    vec2 current=vec2(-.0021,.0014)*t;
    vec2 bank=texture(uAtlas,hit*cycles(.0621)+current).rg;
    float activeBank=smoothstep(.49,.764,bank.x*.61+bank.y*.39);
    float shear=smoothstep(.167,.386,length(slope)+.131*cap.g);
    float activeCells=.439+smoothstep(-.17,.34,tiny.r+cap.r*.54);
    surface+=vec3(.009,.458,.671)*uMoon.w*activeBank*shear*activeCells;
    float mu=clamp(dot(exitDir,uMoon.xyz),0.,1.);
    float nearMoon=pow(mu,39.);
    float diskLight=pow(mu,1040.);
    float bluePath=pow(max(dot(dir,uLunar.xyz),0.),24.);
    surface+=uMoon.w*(vec3(.051,.119,.164)*bluePath+
      skyWeight*(vec3(.038,.108,.17)*(.34+1.46*nearMoon)+vec3(.68,.89,1.)*2.41*diskLight));
  }
  float sheen=pow(max(.0,dot(dir,uSun)),5.);
  surface+=vec3(.27,.43,.34)*(toward+.42*sheen)*day*(1.-uMoon.w);
  if(uPack.z>0.) {
    float vicinity=opacityAt(dir.xz*plane,4.62);
    surface*=mix(vec3(1.),vec3(.46,.69,.95),vicinity*(1.-skyWeight));
    surface+=vec3(.274,.51,.578)*vicinity*(.54+.82*skyWeight)*day;
  }
  float rangeFade=smoothstep(.007,.135,dir.y)*(1.-smoothstep(58.,123.,plane));
  vec3 clarity=exp(-mix(vec3(.062,.031,.022),vec3(.112,.057,.086),uZone.w)*max(.0,plane)*(.83+uSea.w*.69));
  return mix(water,waterPath(surface,water,plane,clarity),rangeFade);
}
`
