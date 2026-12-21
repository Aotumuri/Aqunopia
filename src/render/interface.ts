import { entrained } from './windrow.ts'

// Direction from inside the water. Intersect the displaced boundary twice,
// then exchange the reflected and transmitted hemispheres by their Fresnel
// weights. The external horizon occupies only the refracted sky window.
export const waterIndex=1.333
export const refraction=`
const float waterIndex=${waterIndex};
vec3 windowRay(vec3 dir,vec3 normal,float dayMix,float sea,out float skyWeight) {
  float cosI=clamp(dot(dir,normal),.001,1.);
  float eta=waterIndex;
  float disc=1.-eta*eta*(1.-cosI*cosI);
  // Integrate also over short unresolved slopes on exposed water.
  float footprint=fwidth(disc);
  float aa=mix(clamp(footprint*.33,.004,.095),clamp(footprint*.62+.082,.105,.251),sea);
  // For a pixel straddling total internal reflection integrate the
  // transmissive portion separately. Its centre lies on the sky side.
  float openDisc=disc+.5*dayMix*max(.0,aa-disc);
  float cosT=sqrt(max(0.,openDisc));
  vec3 exitDir=normalize(dir*eta+normal*(cosT-eta*cosI));
  float rs=(eta*cosI-cosT)/(eta*cosI+cosT);
  float rp=(cosI-eta*cosT)/(cosI+eta*cosT);
  skyWeight=(1.-.5*(rs*rs+rp*rp))*smoothstep(-aa,aa,disc);
  return exitDir;
}
`

export const boundary=`
uniform sampler2D uMirror;
uniform highp int uMirrored;
uniform mat4 uReflection;
uniform vec3 uShift;
${refraction}
${entrained}

vec3 waveSample(vec2 p) {
  if(uFocused>0) {
    vec3 w=texture(uWaves,p*(1./16.),-.75).rgb-.5;
    return vec3(w.xy,w.z/1.4)*(1.-smoothstep(51.,65.,depth));
  }
  vec2 drift=vec2(.012,-.007)*uWeather.z;
  vec2 s=texture(uAtlas,p*cycles(vec2(.046,.081))+drift).rg-.5;
  return vec3(s*.65,0.);
}

vec2 surfaceSlope(vec3 wave,vec2 hit,float plane,float dayMix,out vec2 cap,out vec2 tiny) {
  vec2 drift=vec2(.043,-.019)*uWeather.z;
  cap=texture(uAtlas,hit*cycles(vec2(.291,.961))+drift+wave.xy*.067).rg-.5;
  tiny=texture(uAtlas,hit.yx*cycles(vec2(1.62,.47))-drift*1.6).gr-.5;
  vec2 slope=wave.xy*(1.+.225*clearDay())+.27*cap+.152*tiny;
  // Short wind ripples travel over the longer swell. Stretch the
  // crests across the wind and let a passing flank shelter the next
  // patch. Rates wrap at the same camera rebase as the large waves.
  if(dayMix>0.) {
    vec2 fine=mat2(2.4375,.3125,-.75,.9375)*hit+.29*wave.xy+.096*cap;
    vec2 shortWave=texture(uAtlas,fine+fract(vec2(-.715,.013)*uWeather.z)).rg-.5;
    float exposed=smoothstep(-.141,.103,dot(wave.xy,vec2(-.92,.38))+.39*cap.x);
    float wind=dayMix*(1.-smoothstep(2.,15.,plane))*(.476+.611*exposed);
    slope+=mat2(.217,-.067,.035,.091)*shortWave*wind;
    if(uFocused>0 && clearDay()>0.) {
      vec2 chop=hit+.124*wave.xy+.033*cap;
      vec2 ripple=vec2(texture(uWaves,.5*chop).a,
        texture(uWaves,mat2(.3125,.4375,-.4375,.3125)*chop).a)-.5;
      float spread=clearDay()*(.236+.562*exposed)*(1.-smoothstep(5.,23.,plane));
      slope+=mat2(.697,-.241,.218,.332)*ripple*spread;
    }
  }
  return slope;
}

// Entrained air gathers on the steep front of a crest. The
// broader wake moves with the top layer after the crest passes.
// Both planes repeat at the 4096 m current and camera wraps.
float foamCover(vec2 hit,vec3 wave,vec2 cap,float plane) {
  vec2 air=aeration(hit,.01);
  vec2 eddy=hit-uWeather.xy+.136*wave.xy+.057*cap;
  vec2 film=texture(uAtlas,mat2(583.,335.,-927.,1417.)*(eddy/1024.)).rg-.5;
  vec2 lace=texture(uAtlas,mat2(3.25,-2.1875,2.375,4.875)*eddy+.102*film).rg-.5;
  float front=dot(wave.xy,vec2(-.92,.38))+.713*wave.z;
  float white=smoothstep(.096,.277,front+.274*film.x+.129*cap.y);
  float tear=smoothstep(.083,.263,film.y+.424*film.x+.762*lace.x+.417*lace.y);
  float foam=white*air.y*(.063+2.37*tear);
  float wake=air.x*(.018+.268*tear);
  float froth=clearDay()*(1.-smoothstep(9.,22.,plane))*(foam+wake);
  return 1.-exp(-1.62*froth);
}

vec3 airLight(vec3 exitDir,vec3 noon,float alignment,float spread,float spot,float disk) {
  // Near sunset the low air facing the sun warms before the
  // opposite sky. Light returned from the bottom stays blue.
  float altitude=sat(exitDir.y);
  float lowAir=exp(-4.23*altitude);
  float heat=lowAir*(.278+.722*alignment)+.524*spread;
  vec3 blue=mix(vec3(.054,.257,.672),vec3(.192,.752,1.034),1.-altitude);
  vec3 late=mix(blue,vec3(1.482,.673,.302),sat(heat));
  float scattering=dot(exitDir,uIncident);
  vec3 clear=noon*mix(vec3(.573,.609,.776),vec3(.865,.966,1.128),scattering*scattering);
  float hazy=pow(max(.0,scattering),3.);
  clear=mix(clear,vec3(.811,.973,1.111),clearDay()*(.141+.44*hazy));
  vec3 dome=mix(clear,late,uSea.z);
  // A high, wind-stretched veil is fixed in air space. A passing
  // wave changes which part is visible through the same pixel.
  vec2 weather=exitDir.xz/(.163+altitude);
  weather=mat2(.84,-.543,.543,.84)*weather*vec2(.331,.561)+uWeather.w*vec2(.00048,-.00037);
  vec2 cirrus=texture(uAtlas,weather).rg;
  float streak=smoothstep(.513,.841,dot(cirrus,vec2(.641,.359)));
  vec3 veil=mix(vec3(.846,.971,1.236),vec3(.917,.648,.546),uSea.z);
  dome=mix(dome,veil,.49*streak*smoothstep(.061,.257,altitude));
  vec3 sunColor=mix(vec3(.972,.958,.891),vec3(1.613,1.007,.518),uSea.z);
  dome+=sunColor*(.586*spread*spread+2.174*spot+8.4*disk);
  return dome;
}

vec3 waterline(vec3 dir, float level, vec3 water, float column) {
  vec2 hit=uEye.xz+dir.xz*level;
  vec3 wave=waveSample(hit);
  // Near grazing incidence several folds can enter one pixel.
  // Let their mean height take over before the displaced lookup
  // folds back and stretches a single facet to a vertical line.
  float shift=smoothstep(.039,.32,dir.y);
  float plane=level+wave.z*shift/max(.12,dir.y);
  hit=uEye.xz+dir.xz*plane;
  wave=waveSample(hit);
  float dayMix=smoothstep(.11,.493,day);
  vec2 cap,tiny;
  vec2 slope=surfaceSlope(wave,hit,plane,dayMix,cap,tiny);
  vec3 normal=normalize(vec3(-slope.x,1.,-slope.y));
  float skyWeight;
  vec3 exitDir=windowRay(dir,normal,dayMix,clearDay(),skyWeight);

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
    // A sharp change of slope maps one pixel to a broad patch
    // of the bank. Bound the footprint at a grazing fold.
    float aperture=mix(.57,1.61,uZone.w);
    vec2 dx=dFdx(coord)*aperture;
    vec2 dy=dFdy(coord)*aperture;
    if(skyWeight<.999) {
      float edge=1.-smoothstep(.73,.997,max(abs(sampleUV.x),abs(sampleUV.y)));
      float texels=max(length(dx),length(dy))*304.;
      float lod=min(mix(4.34,8.,uZone.w),.5*log2(1.+3.2*uZone.w+texels*texels));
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
  vec3 zenith=mix(vec3(.124,.537,1.02),vec3(.165,.482,.861),clearDay());
  vec3 noon=mix(vec3(.781,.994,1.26),zenith,sqrt(sat(exitDir.y)));
  float alignment=max(0.,dot(exitDir,uIncident));
  float spread=pow(alignment,20.);
  float spot=pow(alignment,540.);
  float disk=1.-smoothstep(.00014,.00058,1.-alignment);
  vec3 sky=noon+vec3(.98,.93,.67)*spread+vec3(1.,.98,.89)*(2.4*spot+7.2*disk);
  float toward=pow(max(dot(dir,uSun),0.),34.);
  vec3 tint=mix(vec3(1.),vec3(1.5,.74,.49),uSea.z);
  vec3 surface=mix(reflected,sky,skyWeight)*tint;
  if(dayMix>0.) {
    vec3 dome=airLight(exitDir,noon,alignment,spread,spot,disk);
    // Combine reflected and transmitted radiances in approximately
    // linear space. Only light crossing the interface gains n².
    vec3 inside=reflected*mix(vec3(1.),vec3(.931,.956,1.034),uSea.z);
    inside*=mix(vec3(1.),vec3(1.611,1.248,1.241),clearDay());
    if(clearDay()>0. && uFocused>0) {
      inside=mix(inside,vec3(.947,1.073,1.123),foamCover(hit,wave,cap,plane));
    }
    vec3 outside=dome*waterIndex*(1.-clearDay()*vec3(.184,.241,.217));
    float distanceHaze=(1.-exp(-.083*plane))*clearDay();
    float mist=(.079+.47*pow(max(.0,dot(dir,uSun)),3.))*distanceHaze;
    inside=mix(inside,vec3(.822,.775,.968),mist);
    float glancing=exp(-.33*depth)*(1.-smoothstep(.037,.65,dir.y));
    inside+=glancing*clearDay()*vec3(.277,.257,.163)*(.43+bank+2.1*wave.z);
    vec3 boundaryLight=sqrt(mix(inside*inside,outside*outside,skyWeight));
    surface=mix(surface,boundaryLight,dayMix);
  }
  surface*=day*(1.-.64*uMoon.w)*mix(vec3(1.),vec3(.819,.767,.738),uZone.w);
  surface+=vec3(.041,.069,.137)*(1.-day)*(.37+.52*skyWeight+spot*(1.-uMoon.w));
  if(uLunar.w>.001) {
    // Patches of mechanically disturbed plankton follow the crests.
    // Coherent drift follows the water instead of camera translation.
    vec2 current=vec2(-.0021,.0014)*uWeather.w;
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
  vec3 halo=mix(vec3(.27,.43,.34),vec3(.316,.454,.482),clearDay());
  surface+=halo*(1.-.72*clearDay())*(toward+(.42-.03*dayMix)*sheen)*day*(1.-uMoon.w);
  if(uPack.z>0.) {
    float vicinity=opacityAt(dir.xz*plane,4.62);
    surface*=mix(vec3(1.),vec3(.46,.69,.95),vicinity*(1.-skyWeight));
    surface+=vec3(.274,.51,.578)*vicinity*(.54+.82*skyWeight)*day;
  }
  float rangeFade=smoothstep(.007,.135,dir.y)*(1.-smoothstep(58.,123.,plane));
  vec3 clarity=exp(-mix(vec3(.062,.031,.022),vec3(.138,.092,.107),column)*max(.0,plane)*(.83+uSea.w*.69));
  return mix(water,waterPath(surface,water,plane,clarity,column),rangeFade);
}
`
