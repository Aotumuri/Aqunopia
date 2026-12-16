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
// Small planktivores. A soft return from warm tissue and narrow reflections
// of the sky window sit on top of the sloped scales in the normal map.
const flesh=`
// Deep scatter carries the same warm pigment through the scaled stump
// and the adjacent web where the two normals diverge. Local lights
// remain active in shadow and under the night lamp.
vec3 tissue=vec3(.484,.074,.023)*sunlit*(.78+.22*lateral);
float weight=clamp(2.9*sunlit,0.,1.)*(1.-.86*uFrame.y);
outgoingLight=mix(outgoingLight,tissue,.84*weight*peduncle);
`
const lamellae=`
float crown=clamp(.5+.5*nSea.y,0.,1.);
float rim=softEdge*softEdge;
vec3 skyHue=mix(vec3(.413,.347,.289),vec3(.37,.541,.814),lateral);
vec3 deep=diffuseColor.rgb*(.063+.094*crown);
vec3 reflectionColor=skyHue*((.026+.041*rim)*skylight+.029*rim);
outgoingLight=exposure*(.916*outgoingLight+sunlit*(deep+reflectionColor));
float peduncle=1.-smoothstep(.0,.119,vMapUv.x);
${flesh}
`
const orbit=`
float delta=length(reflection-uSun);
float width=max(.05,.417*length(fwidth(reflection)));
float pinpoint=exp(-delta*delta/(width*width));
float high=smoothstep(.623,.682,reflection.y);
outgoingLight=outgoingLight*.367+sunlit*(.026*vec3(.523,.728,.964)*high+
  vec3(.794,.855,.857)*pinpoint*.341+vec3(.027,.041,.072)*softEdge*softEdge);
`
function rays(translucent,basslet=false) {
  return `
float rib=vUv.x*${basslet?'160.':'64.'};
float width=clamp(fwidth(rib)*.54,.025,.56);
float gap=abs(fract(rib+.5)-.5);
float strip=(1.-smoothstep(.044-width,.104+width,gap))*(1.-smoothstep(.184,.547,width));
float outer=smoothstep(.5,.99,1.-vUv.y);
float fold=cos(6.2831853*(rib-.123))*(1.-smoothstep(.136,.51,width));
float transmission=smoothstep(-.31,.75,dot(-nSea,uSun));
vec3 silk=outgoingLight*(.871+.108*fold+.072*strip);
silk+=sunlit*(diffuseColor.rgb*(.203+.42*transmission+.057*strip)
  + vec3(.059,.113,.129)*(.33+outer)*(.31+strip)*(.24+skylight));
outgoingLight=silk*(.289+.711*exposure);
`+(basslet?`
// glTF V runs from the tip to the base. Each fin uses a separate U
// interval so the scaled caudal root can grade into a clear outer crescent.
float group=floor(4.*vUv.x+.001);
float lobe=step(.5,group)*(1.-step(1.5,group));
float paired=step(2.5,group);
float axial=smoothstep(.136,.687,vUv.y+.039*fold);
float stripe=(1.-smoothstep(.038,.233,diffuseColor.g))*paired;
float veil=.436+.149*strip-.091*outer+.036*fold-.128*paired+.51*stripe+.18*lobe;
diffuseColor.a=mix(veil,.683+.309*lobe,axial*(.31+.69*lobe));
outgoingLight*=mix(vec3(1.,.916,.873),vec3(.801,.764,.768),stripe);
outgoingLight*=1.-vec3(.036,.213,.267)*lobe*axial;
float distanceFromSkin=(1.-vUv.y)*(.83+2.7*abs(fract(vUv.x*4.)-.225));
float peduncle=lobe*(1.-smoothstep(.296,.786,distanceFromSkin));
${flesh}
`:translucent?`
diffuseColor.a=clamp(.34+.248*strip-.215*outer+.057*fold,.059,.713);
`:'')
}

// The more silvered flank returns a narrow band of sky between the
// tilted plates. Grazing light shifts the return from green to blue.
const iridescence=`
float silver=smoothstep(.113,.236,metalness);
float glass=softEdge*softEdge;
float facet=smoothstep(.057,.427,diffuseColor.g-diffuseColor.r);
float turn=clamp(.617*lateral+.84*glass,0.,1.);
vec3 pearl=mix(vec3(.317,.791,.542),vec3(.214,.58,.946),turn);
float direct=pow(max(0.,dot(reflection,uSun)),22.);
float trough=exp(-12.*(reflection.y-.071)*(reflection.y-.071));
float sheen=(.016+.057*skylight+.061*trough+.197*direct+.082*glass);
vec3 scatter=diffuseColor.rgb*(.082+.038*nSea.y);
vec3 returnLight=pearl*sheen*(.32+.68*facet)*(.42+1.62*silver);
outgoingLight=exposure*(.904*outgoingLight+sunlit*(scatter+returnLight));
`

function folds(small) {
  return `
float group=floor(vUv.x*4.+.001);
float tail=step(.5,group)*(1.-step(1.5,group));
float wing=step(2.5,group);
float t=1.-vUv.y;
float rayNumber=vUv.x*128.;
float gap=abs(fract(rayNumber+.5)-.5);
float blur=clamp(.5*fwidth(rayNumber),.023,.64);
float visibility=1.-smoothstep(.163,.562,blur);
float fork=smoothstep(.46,.879,t);
float spacing=abs(gap-.148*fork);
float thread=1.-smoothstep(.025-blur,.09+blur,spacing);
float ray=thread*visibility;
float fibre=cos(6.283185*rayNumber)*visibility;
float segment=abs(fract(t*23.+.14*fibre)-.5);
float joint=(1.-smoothstep(.027,.171,segment))*(1.-smoothstep(.01,.04,fwidth(t)));
float forward=smoothstep(-.114,.886,dot(-nSea,uSun));
vec3 tissue=diffuseColor.rgb*(.126+.388*forward+.074*fibre);
vec3 bone=vec3(.123,.204,.197)*(.38+.46*skylight)*ray*(1.-.36*joint);
outgoingLight=(.417+.583*exposure)*(.843*outgoingLight+sunlit*(tissue+bone));
float fin=${small?'.346':'.61'}-.127*wing+.113*tail;
float vane=fin+.217*ray+.054*fibre-.151*t;
float root=1.-smoothstep(.056,.587,t+.028*fibre);
diffuseColor.a=clamp(mix(vane,.884+.113*tail,root),.079,.996);
`
}

const finish={m45:scales,m57:lamellae,m46:orbit,m72:iridescence,m73:iridescence,
  m74:folds(false),m75:folds(true)}

export function reefskin(shader,key) {
  const code=finish[key]??rays(key==='m47',key==='m58')
  shader.fragmentShader=shader.fragmentShader.replace('#include <opaque_fragment>',
    '{'+field+code+'}\n#include <opaque_fragment>')
}
