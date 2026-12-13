// Pigmentation is measured in bind space. A gill can flare or the lower
// lip can roll without sliding the skin over it.
export const planes=`
vec4 coat(sampler2D atlas,vec3 axes,vec3 p) {
  return axes.x*texture(atlas,p.yz+.713)+axes.y*texture(atlas,p.zx+.113)
    +axes.z*texture(atlas,p.xy);
}
`

export const shagreen=`
float side=abs(vRest.z);
vec3 axes=normalize(vBindNormal);
axes*=axes;
vec4 tissueGrain=coat(uAtlas,axes,vRest*12.836);
vec4 denticles=coat(uAtlas,axes,vRest*43.19+.023*tissueGrain.rga);
vec3 offset=vec3(.21,.14,-.53)*vOrigin;
vec4 patches=coat(uAtlas,axes,vRest*.95+offset);
vec4 fog=coat(uAtlas,axes,vRest*1.37+.026*patches.rag-offset);
vec4 stipple=coat(uAtlas,axes,vRest*6.53+.049*fog.rag);
float age=smoothstep(3.2,5.2,vOrigin);
float flecks=stipple.a*.21+tissueGrain.r*.25+denticles.a*.16;
float cloud=.54*patches.r+.46*fog.r;
float patina=smoothstep(.527,.784,flecks+.38*cloud);
float snout=smoothstep(.287,.478,vRest.x);
float stain=smoothstep(.534,.697,.56*cloud+.31*fog.g+.13*stipple.a);
vec3 dun=mix(vec3(.421,.375,.31),vec3(.237,.246,.246),cloud);
float throat=1.-smoothstep(-.08,.027,vRest.y);
float spatter=smoothstep(.493,.713,stipple.g*.42+tissueGrain.g*.25+patches.r*.33);
float pale=patina*(.247+.362*snout+.19*age)+stain*.211;
float lip=1.-smoothstep(.007,.034,abs(vRest.y-.008+.017*side));
float bleach=lip*smoothstep(.433,.487,vRest.x)*(.36+.58*fog.r);
float scar=abs(vRest.y-.031+.092*(vRest.x-.223)+.0034*stipple.g+.0008*denticles.g);
float old=smoothstep(.131,.163,vRest.x)*(1.-smoothstep(.182,.233,vRest.x));
old*=smoothstep(.024,.06,vRest.z)*(1.-smoothstep(.00013,.00129,scar))*(.4+.6*age);
float mask=smoothstep(.012,.049,diffuseColor.g);
// Finer fields follow ridges on a scale of centimetres to millimetres.
vec4 mottling=coat(uAtlas,axes,vRest*10.97+offset+.033*stipple.rga);
vec4 scuff=coat(uAtlas,axes,vRest*23.41+.036*mottling.gra+offset);
vec4 pocks=coat(uAtlas,axes,vRest*65.72+.011*scuff.rga);
float ink=smoothstep(.531,.719,mottling.g*.37+stipple.r*.23+scuff.g*.4);
float grain=1.-smoothstep(.41,.69,pocks.r*.48+scuff.r*.313+stipple.g*.207);
float faceDust=smoothstep(.51,.688,.22*fog.r+.29*mottling.r+.286*scuff.g+.204*pocks.g);
float eyelid=exp(-6800.*dot(vRest.xy-vec2(.392,.004),vRest.xy-vec2(.392,.004)));
float track=smoothstep(.747,.853,.31*pocks.a+.69*scuff.g);
float snoutLine=vRest.y-.007+.023*abs(vRest.x-.403)+.011*(mottling.r-.5);
float banding=exp(-1.52e4*snoutLine*snoutLine)*smoothstep(.377,.435,vRest.x);
float paleDots=pow(max(0.,faceDust),2.)*(.075+.169*snout+.091*banding);
float pores=mask*(.78*ink+.68*track);
float slush=smoothstep(.456,.699,stipple.g*.37+tissueGrain.a*.197+.433*cloud);
float marbled=snout*mask*(.35+.65*bleach)*slush*(.34+.66*ink);
diffuseColor.rgb*=.104+.898*cloud+.328*spatter+.271*(fog.a-.5);
diffuseColor.rgb=mix(diffuseColor.rgb,dun,mask*clamp(.58*pale,0.,.62));
diffuseColor.rgb+=mask*vec3(.293,.272,.261)*(.68*bleach+.281*old+.096*snout*throat*spatter);
diffuseColor.rgb*=mix(vec3(.94,.91,.87),vec3(.747,.619,.677),snout*.64+eyelid*.32);
diffuseColor.rgb*=1.-min(.81,pores);
diffuseColor.rgb*=1.-.28*eyelid;
diffuseColor.rgb+=mask*vec3(.91,.846,.766)*(paleDots+.009*grain+.163*banding*(.27+faceDust)+.194*marbled);
// A fine nap follows the surface around the whole fish. Compute a
// gradient in the final pose rather than tilting towards fixed axes.
vec4 nap=coat(uAtlas,axes,vRest*137.7+offset);
float scale=1.-smoothstep(.00013,.0011,length(fwidth(vRest)));
float nub=.28*tissueGrain.a+.34*stipple.a+.24*nap.r+.14*pocks.r;
float grit=smoothstep(.523,.782,nub);
float relief=.00068*nub+.00019*nap.g+.0019*mottling.g+.0013*scuff.r;
vec3 dx=dFdx(-vViewPosition),dy=dFdy(-vViewPosition);
vec3 sx=cross(dy,normal),sy=cross(normal,dx);
float det=dot(dx,sx);
vec3 slope=(dFdx(relief)*sx+dFdy(relief)*sy)*sign(det)/max(abs(det),1.e-10);
normal=normalize(normal-slope*(.51+.49*scale));
diffuseColor.rgb*=1.+(.63*(tissueGrain.a-.5)+.38*(nap.g-.5)-.26*grit)*scale;
roughnessFactor=clamp(.438+.183*fog.r+.078*patches.g-.182*patina+.139*grit,.352,.836);
`
