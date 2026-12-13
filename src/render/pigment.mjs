import { planes, shagreen } from './shagreen.mjs'

// Bind-space coordinates stay attached to the folded fin and jaw.
// Only the soft field under the skin changes with the animal's pulse.
const extent=`
varying vec3 vRest;
varying vec2 vCoat;
varying float vOrigin;
`
const cuticle=`
vec2 flow=vec2(vRest.x+vRest.z*.421,vRest.y-vRest.z*.863);
vec4 tissueGrain=texture(uAtlas,flow*12.836);
vec4 denticles=texture(uAtlas,flow*43.19+.023*tissueGrain.rg);
float nearSkin=1.-smoothstep(8.,29.,length(vViewPosition));
vec3 pits=vec3(denticles.rg,tissueGrain.g)-.5;
float spot=smoothstep(.53,.791,.37*tissueGrain.a+.46*denticles.g+.17*denticles.r);
normal=normalize(normal+mat3(viewMatrix)*(pits*(.207+.18*spot)*nearSkin));
diffuseColor.rgb*=1.+nearSkin*((tissueGrain.g-.5)*.47+(denticles.a-.5)*.36-.31*spot);
float sheen=.76+.397*tissueGrain.a+.226*spot;
roughnessFactor=clamp(roughnessFactor*sheen,.21,.843);
`

// Split crowns, attached in bind space. Derive relief in the tangent
// plane of the deformed surface. Remove it before the tips alias.
const crowns=`
vec2 skinUV=vec2(vRest.x+.27*vRest.y,vRest.z+.41*vRest.y);
vec2 lattice=skinUV*vec2(2461.,2897.)+3.86*tissueGrain.rg+1.09*denticles.rg;
vec2 dLu=dFdx(lattice),dLv=dFdy(lattice);
float footprint=max(length(dLu),length(dLv));
float resolved=1.-smoothstep(.073,.276,footprint);
vec2 gradient=vec2(0.);
if(resolved>0.) {
  vec2 tile=floor(lattice);
  float height=0.;
  float crown=0.;
  float pigmentWeight=0.;
  // Cover the four adjacent nodes. A soft union avoids a cut across a
  // crown at a cell boundary, even where two groups merge.
  for(int i=0;i<4;i++) {
    vec2 id=tile+vec2(float(i%2),float(i/2));
    float salt=textureLod(uAtlas,(id+.5)/256.,0.).a;
    vec3 seed=fract(vec3(7.339,13.113,53.79)*salt);
    float shape=1.52+.63*seed.z;
    vec2 cell=(lattice-id+.82*(seed.xy-.5))*shape;
    float rake=.56*salt-.28+.56*(tissueGrain.r-.5);
    cell.y+=cell.x*rake;
    float fork=abs(cell.y)-.167-.12*seed.x+.23*cell.x;
    float a=clamp((cell.x*cell.x+fork*fork*4.78-.051)/.884,0.,1.);
    float b=clamp((dot(cell*vec2(.874,1.23),cell)-.12)/.8,0.,1.);
    float split=1.-a*a*(3.-2.*a);
    float shield=1.-b*b*(3.-2.*b);
    float sizeWeight=.34+.71*salt+.39*denticles.r;
    float k=(.74*split+.32*shield)*sizeWeight;
    if(k>height) {
      height=k;
      vec2 da=vec2(cell.x,0.)+4.78*fork*vec2(.23,sign(cell.y));
      vec2 dh=da*(.74*a*(1.-a)/.884)+cell*vec2(.874,1.23)*(.4*b*(1.-b));
      gradient=-12.*vec2(dh.x+rake*dh.y,dh.y)*shape*sizeWeight;
    }
    crown=max(crown,shield);
    pigmentWeight+=shield*(.5-seed.x);
  }
  gradient*=resolved*.000283;
  diffuseColor.rgb*=1.+resolved*(.181*height-.069+.293*pigmentWeight-.064*(1.-crown));
  roughnessFactor=clamp(roughnessFactor+resolved*(.046-.13*crown+.057*pigmentWeight),.23,.713);
}
vec3 dx=dFdx(-vViewPosition),dy=dFdy(-vViewPosition);
vec3 sx=cross(dy,normal),sy=cross(normal,dx);
float det=dot(dx,sx);
vec3 slope=(dot(gradient,dLu)*sx+dot(gradient,dLv)*sy)*sign(det)/max(abs(det),1.e-10);
normal=normalize(normal-slope);
`

const tissue=`
vec2 patchUV=vec2(vRest.x+vRest.z*.413,vRest.y+vRest.z*.811);
vec4 cloud=texture(uAtlas,patchUV*.723);
vec4 fiber=texture(uAtlas,patchUV*7.163+.014*cloud.rg);
float wave=uFrame.x*.469+vOrigin*.676;
float edge=1.-abs(dot(normal,normalize(vViewPosition)));
float haze=.5+.5*cos(wave-9.326*abs(vRest.z)+vRest.x*6.71+.47*cloud.g);
float light=.008+.039*haze+.082*pow(edge,2.63);
vec3 cold=vec3(.084,.677,.871);
vec3 warm=vec3(.417,.317,.531);
float mantle=smoothstep(.264,.527,vRest.x)*(.314+.51*cloud.r);
vec3 scattered=mix(cold,warm,mantle)*(.46+.61*cloud.g+.31*fiber.r);
float fine=(tissueGrain.r-.5)*.28+(denticles.g-.5)*.537-.19*spot;
scattered*=1.+nearSkin*fine;
outgoingLight+=scattered*(.0027+.013*edge*edge+light*sqrt(max(0.,diffuseColor.g)));
`

const hide=`
float shoulder=smoothstep(.11,.39,abs(vRest.z));
float vein=.41+.73*haze+.151*fiber.g;
float lines=sin(abs(vRest.z)*794.+vRest.x*83.+.61*cloud.g);
float ridge=1.-smoothstep(.47,1.97,fwidth(vRest.z)*794.);
outgoingLight*=1.+shoulder*lines*ridge*.087+.184*(fiber.g-.5);
outgoingLight+=totalEmissiveRadiance*(vein-1.);
outgoingLight+=scattered*(.019+.083*shoulder)*(.18+edge*.66)*(.77+.35*cloud.r);
`

const organ=`
float along=1.-vCoat.y;
float angle=vCoat.x*6.283185;
float phase=along*2.34+.72*cloud.r+.53*fiber.g;
float ring=cos(angle+phase);
float corrugation=along*233.1+cos(angle*3.+phase)*1.63+3.73*fiber.r+6.*tissueGrain.r;
float ridge=sin(corrugation)*(1.-smoothstep(.3,2.3,fwidth(corrugation)));
float tip=smoothstep(.32,.895,along)*(1.-smoothstep(.923,1.,along));
float fuel=.19+.81*pow(.5+.5*cos(along*32.-wave*1.71+.94*fiber.g),2.);
float pore=pow(max(0.,ring),3.);
float hot=tip*fuel*(.19+.81*pore);
float thread=.024*smoothstep(.08,.71,along)*(.7+.3*haze);
float muscle=.5+.5*cos(angle*7.+phase+3.81*tissueGrain.g);
float pearl=smoothstep(.64,.83,denticles.a*.63+tissueGrain.r*.37);
float root=1.-smoothstep(.08,.33,along);
float sac=pow(max(0.,cos(angle*2.+phase+sin(21.*along))),4.);
outgoingLight*=.487+.38*cloud.r+.31*fiber.g+.198*muscle+.054*ridge;
outgoingLight+=scattered*(hot*.687+thread)+vec3(.166,.044,.029)*hot*hot;
outgoingLight+=vec3(.264,.127,.047)*(pearl*.72+.007*ridge+.11*root*sac);
outgoingLight+=vec3(.039,.781,.847)*sac*(.009+.28*pearl)*(.36+.67*haze);
`

const lip=`
float arch=smoothstep(.17,.449,vRest.x)*(1.-smoothstep(.135,.24,abs(vRest.z)));
float moisture=.72+.387*cloud.r+.261*(fiber.g-.5);
outgoingLight*=moisture;
outgoingLight+=vec3(.123,.057,.027)*diffuseColor.rgb*(.36+.8*arch);
`

export function pigment(shader,kind) {
  const shark=kind==='m44'
  const bind=shark?'varying vec3 vBindNormal;\n':''
  const layer=shark?'':tissue+(kind==='m35'?hide:kind==='m36'?organ:lip)
  shader.vertexShader=extent+bind+shader.vertexShader.replace('#include <begin_vertex>',
    '#include <begin_vertex>\nvRest=position;vCoat=uv;vOrigin=length(modelMatrix[0].xyz);'+(shark?'vBindNormal=normal;':''))
  shader.fragmentShader=extent+bind+(shark?planes:'')+shader.fragmentShader
    .replace('#include <lights_physical_fragment>',(shark?shagreen:cuticle+(kind==='m35'?crowns:''))+'\n#include <lights_physical_fragment>')
    .replace('#include <opaque_fragment>',layer+`
#ifdef USE_COLOR_ALPHA
outgoingLight*=vColor.a;
#endif
#include <opaque_fragment>`)
}
