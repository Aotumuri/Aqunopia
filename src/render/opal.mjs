// A local probe supplies the broad forms visible in dense opal. Evaluate the transmitted
// lobe inside the existing light loop, after range, cone and visibility.
// The packed attribute measures a perpendicular wall in metres. The
// viewing path approaches the refracted chord at glancing incidence.
const transmission=`
#include <lights_physical_pars_fragment>
vec3 opalFilter,opalReturn;
// The probe is an angular field of diffuse reflectance without lights.
// Sample manually for a prescribed width even across the meridian.
vec3 glassView(vec3 d,float blur) {
#ifdef USE_MAP
  vec3 r=normalize(d);
  float u=dot(r.xz,r.xz)<.000001?.5:atan(r.z,r.x)*RECIPROCAL_PI2+.5;
  vec2 coord=vec2(u,.5-asin(clamp(r.y,-1.,1.))*RECIPROCAL_PI);
  float band=log2(max(1.,float(textureSize(map,0).x)*blur));
  float guard=.5*exp2(band)/float(textureSize(map,0).y);
  coord.y=clamp(coord.y,guard,1.-guard);
  return textureLod(map,coord,band).rgb;
#else
  return vec3(0.);
#endif
}
void RE_Opal(const in IncidentLight source, const in vec3 pos, const in vec3 n,
    const in vec3 viewDir, const in vec3 coatNormal, const in PhysicalMaterial m,
    inout ReflectedLight result) {
  RE_Direct_Physical(source,pos,n,viewDir,coatNormal,m,result);
  float front=max(0.,dot(n,source.direction));
  // Light scattered by grains on the far side of a polished skin.
  float grazing=1.-max(0.,dot(n,viewDir));
  result.directDiffuse+=source.color*opalFilter*RECIPROCAL_PI*
    (.039+.276*grazing*grazing)*sqrt(front);
  result.directDiffuse+=source.color*RECIPROCAL_PI*opalReturn*(.52+.48*front);
  float rear=max(0.,-dot(n,source.direction));
  float forward=max(0.,-dot(source.direction,viewDir));
  result.directDiffuse+=source.color*opalFilter*RECIPROCAL_PI*rear*(.68+1.26*forward*forward);
}
#undef RE_Direct
#define RE_Direct RE_Opal
`

export function opal(shader,glazed=false) {
  const basis='varying vec3 probeX,probeY,opticalSite;\n'
  const wall=glazed?'attribute vec3 wedge; varying vec3 vWedge;\n':''
  shader.vertexShader=wall+basis+shader.vertexShader.replace('#include <begin_vertex>',`
    #include <begin_vertex>
    mat3 frame=mat3(modelMatrix);
    #ifdef USE_INSTANCING
      frame*=mat3(instanceMatrix);
    #endif
    opticalSite=position*vec3(length(frame[0]),length(frame[1]),length(frame[2]));
    probeX=normalize(frame[0]);
    probeY=normalize(frame[1]);
    ${glazed?`#ifdef USE_MAP
      vWedge=frame*wedge*(.052*mapTransform[0].x/dot(frame[0],frame[0]));
    #else
      vWedge=vec3(0.);
    #endif`:''}
  `)
  shader.fragmentShader=basis+shader.fragmentShader
    .replace('#include <lights_physical_pars_fragment>',transmission)
    .replace('#include <map_fragment>','')
  if(glazed) filmSight(shader)
}

export const opalShell=`
vec3 relativePosition=-vViewPosition*mat3(viewMatrix);
vec3 topNormal=normal*mat3(viewMatrix);
#ifdef USE_MAP
  float thickness=clamp(vMapUv.x,.03846,1.)*.052;
  float fracture=step(.5,vMapUv.y);
#else
  float thickness=.024;
  float fracture=0.;
#endif
vec3 ray=refract(normalize(relativePosition),topNormal,.88);
float chord=thickness/max(.42,-dot(ray,topNormal));
vec3 site=relativePosition+uEye;
mat3 frame=mat3(probeX,probeY,cross(probeX,probeY));
vec3 core=opticalSite+ray*frame*chord*.67;
vec2 plane=core.xz+vec2(1.,-1.)*core.y;
vec4 cloud=texture(uAtlas,plane*cycles(vec2(1.96,1.93)));
vec4 melt=texture(uAtlas,(core.xz+.017*cloud.gr)*cycles(13.13));
vec2 facet=site.xy+vec2(1.,1.)*site.z;
vec4 grit=texture(uAtlas,facet*cycles(6.91));
float milk=smoothstep(.29,.87,.526*cloud.r+.271*cloud.g+.203*melt.r);
float fogging=smoothstep(.37,.76,.61*grit.r+.39*grit.g);
float dust=smoothstep(.397,.913,topNormal.y)*(.163+.797*fogging);
float scars=smoothstep(.677,.761,.627*cloud.g+.35*grit.r+.087*grit.a);
float matte=max(.85*scars,max(dust,fracture));
vec3 dye=clamp(diffuseColor.rgb,0.,.89);
vec3 loss=vec3(8.)+96.*(1.-sqrt(dye))*(1.-sqrt(dye));
vec3 passing=exp(-(loss+vec3(22.*milk))*chord);
opalFilter=passing*(.91-.56*matte);
vec3 incidence=normalize(relativePosition);
vec3 bounce=reflect(incidence,topNormal);
vec3 through=glassView((ray*.69+incidence*.31+topNormal*.57)*frame,.008+.023*milk);
vec3 reflected=glassView(bounce*frame,.005+.031*matte);
float edge=1.-max(0.,dot(topNormal,-incidence));
vec3 sheen=reflected*(.117+.87*edge*edge*edge);
opalReturn=(sheen+1.99*through*passing*passing)*(.91-.79*matte);
vec3 body=dye*(.049+.154*milk+.037*melt.g)*passing;
// A scattering of trapped seeds just under the surface. Drift against
// the fixed exterior by the refracted offset. Dissolve at subpixel scale.
vec2 cells=(core.xy+vec2(.62,-.93)*core.z)*vec2(56.,48.);
vec4 grain=textureLod(uAtlas,(floor(cells)+.5)/256.,0.);
vec2 speck=fract(cells)-(.19+.62*grain.gr);
float size=.021+.097*grain.a;
float gap=length(speck);
float width=max(.006,length(fwidth(cells))*.46);
float visible=(1.-smoothstep(.044,.158,width))*smoothstep(.827,.96,grain.a);
float seed=visible*(1.-smoothstep(size-width,size+width,gap));
float glint=smoothstep(.017,.099,speck.y-.47*speck.x);
body=mix(body,vec3(.013,.029,.041)+glint*passing*.427,seed*(1.-matte));
vec3 haze=mix(vec3(.031,.057,.059),vec3(.269,.296,.229),grit.r);
diffuseColor.rgb=mix(body+.059*dye,haze,matte*(.41+.39*fogging));
roughnessFactor=.099+.048*fogging+.438*matte;
vec3 pits=vec3(grit.ar,grit.g)-.5;
normal=normalize(normal+mat3(viewMatrix)*pits*(.027+.19*matte));
`

// Submerged glazing, in front of an already lit water path. The
// optical column in the colour target belongs to the back surface.
export const windowFilm=`
float fresnel=.0043+.9957*pow(edge,5.);
// Old runs descend under their own weight. Once flooded the upward
// faces gather a second, more granular crust.
vec2 drain=vec2(site.x+site.z,site.y);
vec4 damp=texture(uAtlas,site.xz*cycles(.391));
vec4 tides=texture(uAtlas,(drain+.086*damp.ga+.01*cloud.rg)*cycles(vec2(.97,.157)));
float rim=1.-smoothstep(.026,.036,thickness);
float tide=.357*tides.r+.163*tides.a+.183*damp.g+.154*cloud.r+.143*melt.g;
float salts=smoothstep(.498,.734,tide+.087*rim);
float strand=1.-smoothstep(.003,.037,abs(.593-tide-.114*rim));
float rind=min(.92,.33*rim+.617*salts+.173*strand);
matte=max(matte,rind);
roughnessFactor=max(roughnessFactor,.109+.292*rind);
vec3 path=exp(-(loss*.595+vec3(12.*milk))*chord);
vec3 windowPass=(1.-fresnel)*path*(.944-.769*matte);
float film=dot(windowPass,vec3(.213,.715,.072));
diffuseColor.a=1.-film;
opalReturn=((.32+.19*milk)*through*passing+sheen*2.36)*(.92-.8*matte);
opalFilter*=.67;
diffuseColor.rgb+=dye*(.081+.117*milk);
diffuseColor.rgb=mix(diffuseColor.rgb,mix(vec3(.052,.079,.053),haze*1.39,smoothstep(.27,.82,tides.g)),.71*rind);
`

function filmSight(shader) {
  shader.fragmentShader=`
varying vec3 vWedge;
uniform highp sampler2D uPaneDepth;
uniform sampler2D uPaneColor;
uniform float uPaneFar;
float viewDepth(vec2 p) {
  float z=textureLod(uPaneDepth,p,0.).r;
  return .052*uPaneFar/max(.052,uPaneFar-z*(uPaneFar-.052));
}
`+shader.fragmentShader.replace('#include <colorspace_fragment>',`
    #include <colorspace_fragment>
    if(uPaneFar>0.) {
      // The two smooth skins diverge on the shoulders of a casting.
      // Estimate the second normal from the measured thickness gradient.
      vec3 s=-vViewPosition;
      vec3 n=mat3(viewMatrix)*topNormal;
      vec3 slope=mat3(viewMatrix)*vWedge;
      vec3 second=normalize(n+slope-dot(n,slope)*n);
      vec3 inside=mat3(viewMatrix)*ray;
      vec3 result=refract(inside,second,1./.88);
      vec2 p=gl_FragCoord.xy/vec2(textureSize(uPaneDepth,0));
      float z=viewDepth(p);
      if(z < -s.z) discard;
      if(result.z<-.05 && fracture<.5 && z+s.z>.048) {
        vec3 exitPoint=s+inside*chord;
        vec3 hit=exitPoint+result*max(0.,(z+exitPoint.z)/-result.z);
        float clear=(1.-smoothstep(10.,36.,-s.z))*smoothstep(.06,.42,1.-edge);
        vec2 delta=.5-hit.xy/(2.*hit.z*uScale)-p;
        vec2 q=p+delta*clear*min(1.,.0041/max(.000001,length(delta)));
        if(viewDepth(q) > -s.z+.037) {
          vec3 behind=textureLod(uPaneColor,p,0.).rgb;
          vec3 shifted=textureLod(uPaneColor,q,0.).rgb;
          // Preserve the scalar weight of the resolved water path wherever
          // possible. A bright edge can cross a black bar and vice versa.
          // Reduce that weight until the source fits an unsigned framebuffer.
          vec3 tau=mix(vec3(film),windowPass,.82);
          vec3 residual=tau*min((shifted+.0001)/(behind+.0001),
            (1.0001-shifted)/(1.0001-behind));
          float retain=min(film,min(residual.x,min(residual.y,residual.z)));
          vec3 target=mix(clamp(gl_FragColor.rgb,0.,1.),shifted,tau);
          gl_FragColor=vec4((target-retain*behind)/(1.-retain),1.-retain);
        }
      }
    }
  `)
}
