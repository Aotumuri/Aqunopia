// Compressed reef grazers. Keep incidence in the world lighting frame
// while the membrane ribs and chromatophores move with the skin.
const field=`
vec3 V=normalize(vViewPosition);
vec3 reflection=reflect(-V,normal)*mat3(viewMatrix);
vec3 nSea=normal*mat3(viewMatrix);
float depthBelow=max(0.,uSea.x+(vViewPosition*mat3(viewMatrix)).y);
float sunlit=uSea.y*exp(-.046*depthBelow);
float softEdge=1.-max(0.,dot(V,normal));
float lateral=smoothstep(-.23,.96,reflection.y);
float windowWidth=.087+length(fwidth(reflection))*.31;
float skylight=smoothstep(.657-windowWidth,.657+windowWidth,reflection.y);
float exposure=1.;
#ifdef USE_COLOR_ALPHA
  exposure=vColor.a;
#endif
`
const scales=`
float nacre=clamp(diffuseColor.g*.932+.114,0.,1.);
float fine=.044*sqrt(nacre)+.077*softEdge*softEdge;
vec3 dust=vec3(.457,.747,.825)*lateral+vec3(.84,.764,.425)*(1.-lateral);
vec3 fill=vec3(.094,.163,.176)*(.5+.5*nSea.y)+vec3(.146,.108,.071);
vec3 undercoat=mix(diffuseColor.rgb,sqrt(diffuseColor.rgb),.12);
outgoingLight=exposure*(.852*outgoingLight+sunlit*(fill*undercoat+
  (fine*(.046+skylight*.64)+.047*softEdge*softEdge)*dust));
`
const orbit=`
float delta=length(reflection-uSun);
float width=max(.05,.417*length(fwidth(reflection)));
float pinpoint=exp(-delta*delta/(width*width));
float high=smoothstep(.623,.682,reflection.y);
outgoingLight=outgoingLight*.367+sunlit*(.026*vec3(.523,.728,.964)*high+
  vec3(.794,.855,.857)*pinpoint*.341+vec3(.027,.041,.072)*softEdge*softEdge);
`
function rays(translucent) {
  return `
float rib=vUv.x*40.;
float width=clamp(fwidth(rib)*.54,.025,.56);
float gap=abs(fract(rib+.5)-.5);
float strip=(1.-smoothstep(.044-width,.104+width,gap))*(1.-smoothstep(.184,.547,width));
float outer=smoothstep(.5,.99,vUv.y);
float fold=cos(6.2831853*(rib-.123))*(1.-smoothstep(.136,.51,width));
float transmission=smoothstep(-.31,.75,dot(-nSea,uSun));
vec3 silk=outgoingLight*(.871+.108*fold+.072*strip);
silk+=sunlit*(diffuseColor.rgb*(.203+.42*transmission+.057*strip)
  + vec3(.059,.113,.129)*(.33+outer)*(.31+strip)*(.24+skylight));
outgoingLight=silk*(.289+.711*exposure);
`+(translucent?`
diffuseColor.a=clamp(.34+.248*strip-.215*outer+.057*fold,.059,.713);
`:'')
}

export function reefskin(shader,key) {
  const code=key==='m45'?scales:key==='m46'?orbit:rays(key==='m47')
  shader.fragmentShader=shader.fragmentShader.replace('#include <opaque_fragment>',
    '{'+field+code+'}\n#include <opaque_fragment>')
}
