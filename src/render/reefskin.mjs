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

const keel=`
// Rays lie inside the last scale rows. Blend both surfaces towards
// the same diffuse flesh at their overlap, preserving lamplight.
float weight=clamp(3.1*sunlit,0.,1.)*(1.-.91*uFrame.y);
float ridges=cos(6.283185*channel)*(1.-smoothstep(.144,.496,fwidth(channel)));
float lobe=smoothstep(.53,.88,offset);
vec3 blue=mix(vec3(.017,.116,.084),vec3(.026,.093,.21),lobe);
float mark=1.-smoothstep(.069,.266,abs(offset-.242+.057*ridges));
vec3 base=mix(blue,vec3(.123,.026,.099),mark);
vec3 ink=mix(base,vec3(.018,.297,.233),blade);
vec3 muscle=ink*sunlit*(.885+.187*lateral+.153*ridges);
outgoingLight=mix(outgoingLight,muscle,weight*peduncle*(.889-.108*ridges));
`
// The more silvered flank returns a narrow band of sky between the
// tilted plates. Grazing light shifts the return from green to blue.
const iridescence=`
float silver=smoothstep(.113,.236,metalness);
float glass=softEdge*softEdge;
float facet=smoothstep(-.043,.233,diffuseColor.g-diffuseColor.r);
float dye=smoothstep(.03,.344,diffuseColor.r-diffuseColor.g);
float turn=clamp(.73*lateral+.78*glass,0.,1.);
vec3 pearl=mix(vec3(.086,.941,.447),vec3(.039,.519,.963),turn);
float direct=pow(max(0.,dot(reflection,uSun)),18.);
float trough=exp(-10.*(reflection.y-.071)*(reflection.y-.071));
float sheen=(.086+.143*skylight+.081*trough+.27*direct+.076*glass);
float flank=1.-abs(nSea.y);
float up=.5+.5*nSea.y;
float mantle=smoothstep(.29,.481,vMapUv.x);
float ridge=1.-smoothstep(.753,.91,vMapUv.x);
float layer=clamp(2.31*length(normal-nonPerturbedNormal),0.,1.);
float opacity=exposure*(.964+.036*flank);
vec3 diff=diffuseColor.rgb;
vec3 bright=vec3(.49,1.,.94)*diff;
vec3 tissue=diff*vec3(.106,.293,.363)*(.74+.37*flank+.24*up);
tissue+=dye*vec3(.052,.013,.033)*(.51+.49*up);
vec3 scaleColor=pearl*(.19+.81*facet)*(.434+1.17*silver);
float glitter=mix(.096,.391,silver)*layer*ridge*mantle;
vec3 shell=(sheen*(.73+.27*up)+glitter)*scaleColor;
vec3 diffuseBounce=vec3(.104,.161,.154)*max(0.,-nSea.y)*bright;
outgoingLight=opacity*(outgoingLight*mix(vec3(.71,.849,.965),vec3(.737,.764,.958),silver)
  +sunlit*(shell+tissue+diffuseBounce));
float angle=cos(6.283185*vMapUv.y);
float offset=abs(angle)*.84;
float blade=silver;
float channel=angle*(6.+blade)+.623*vMapUv.x;
float peduncle=1.-smoothstep(.003,.071+.014*sin(6.283185*channel),vMapUv.x);
${keel}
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
vec3 tissue=diffuseColor.rgb*(.084+.283*forward+.037*fibre);
float spindle=(.64+.316*fibre-.129*joint)*(.78+.22*skylight);
vec3 bone=vec3(.051,.143,.166)*spindle*ray*(1.-.42*wing);
outgoingLight=(.417+.583*exposure)*(.843*outgoingLight+sunlit*(tissue+bone));
float fin=${small?'.346':'.61'}-.127*wing+.113*tail;
float vane=fin+.217*ray+.054*fibre-.151*t;
float root=1.-smoothstep(.056,.587,t+.028*fibre);
float stem=tail*(1.-smoothstep(.21,.74,t));
float veinMask=(1.-smoothstep(.106,.357,t))*(1.-wing);
float blade=${small?'1.':'0.'};
vec3 tint=mix(vec3(.028,.197,.231),vec3(.026,.281,.177),blade);
vec3 light=tint*(.619+.182*ray+.125*fibre+.173*skylight);
outgoingLight*=mix(vec3(.47,.68,.91),vec3(.63,.83,.93),blade);
outgoingLight+=sunlit*(light*(.47+.24*wing+.187*stem)+diffuseColor.rgb*.154);
vane+=.086+.112*stem+.071*veinMask-.113*blade;
vane+=.172*(1.-blade)*wing;
float span=abs((vUv.x-.25)*256./(14.+2.*blade)-1.);
float stump=(1.-smoothstep(.0,1.,span))*mix(.334,.379,blade)+mix(.203,.064,blade);
float offset=span;
float channel=rayNumber;
float peduncle=tail*(1.-smoothstep(.01,.325,t-stump+.039*fibre));
vane+=.36*peduncle;
float wingRib=(.753+.102*ray+.041*fibre)*(.94-.184*t);
outgoingLight*=mix(1.,wingRib,wing);
diffuseColor.a=clamp(mix(vane,.884+.113*tail,root),.079,.998);
${keel}
`
}

const finish={m45:scales,m57:lamellae,m46:orbit,m72:iridescence,m73:iridescence,
  m74:folds(false),m75:folds(true)}

export function reefskin(shader,key) {
  const code=finish[key]??rays(key==='m47',key==='m58')
  shader.fragmentShader=shader.fragmentShader.replace('#include <opaque_fragment>',
    '{'+field+code+'}\n#include <opaque_fragment>')
}
