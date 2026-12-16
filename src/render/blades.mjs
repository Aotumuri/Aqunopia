import * as T from 'three'
import { exponent } from './penumbra.ts'

// A retained inspection map must never darken the canopy's sunlight.
// Apply it only to rays that originate at the lamp.
const canopy=T.ShaderChunk.shadowmask_pars_fragment.replace(
  'receiveShadow ? getShadow( spotShadowMap',
  'receiveShadow && abs(spotLights[ i ].decay-'+exponent+')>.0001 ? getShadow( spotShadowMap')

// Thin, rough algal tissue scatters incident light on both sides. Near
// objects keep the authored normal and a broad grazing reflection.
// Distant wrinkles are filtered by the mip chain.
const sheet=`
vec3 sunBeam=mat3(viewMatrix)*uSun;
vec3 viewDir=normalize(vViewPosition);
float distanceToEye=length(vViewPosition);
float beam=max(0.,dot(-viewDir,sunBeam));
float column=max(0.,uSea.x-(-vViewPosition*mat3(viewMatrix)).y);
float visibility=getShadowMask();
float sunlight=uSea.y*exp(-.025*column);
float facing=dot(normal,sunBeam);
float up=(normal*mat3(viewMatrix)).y;
float broad=max(0.,up*.31+.67);
float gloss=roughnessFactor*roughnessFactor;
float spec=pow(max(.0,dot(reflect(-viewDir,normal),sunBeam)),max(6.,1.36/(gloss*gloss)));
float sky=max(0.,(reflect(-viewDir,normal)*mat3(viewMatrix)).y);
float eyeCos=clamp(dot(viewDir,normal),0.,1.);
float rim=pow(1.-eyeCos,4.);
float skin=clamp(dot(viewDir,nonPerturbedNormal),0.,1.);
float back=max(-facing,0.);
float through=beam*beam;
vec3 ambient=vec3(.131,.237,.269)*(.41+.59*broad)*(.09+.91*sunlight);
vec3 light=vec3(.858,1.01,.947)*(.024+max(0.,facing)*.758);
vec3 film;
#ifdef STIPE
  // Tangent rays cross both walls of a gas chamber obliquely. The
  // dark limb frames a warmer core and a narrow skylight reflection.
  float centre=pow(skin,1.63);
  float globe=.136+.864*centre;
  film=vec3(1.67,1.031,.51)*globe*(.231+.23*back+1.72*through);
  #if !defined(CHAMBER) && defined(USE_MAP)
    float fresh=1.-smoothstep(.76,8.41,column);
    #ifdef KELP_SHOOT
      // A lateral bud and its stipe occupy different U repeats.
      // Map the normal of the membrane to the incident hemisphere.
      // The transmitted lobe slides across the cavity as the diver
      // circles it. The optical thickness increases toward the limb.
      float sac=step(3.5,vMapUv.x);
      float alongSac=1.-vMapUv.y;
      float hollow=sac*smoothstep(.206,.581,alongSac);
      float joint=sac*smoothstep(.871,1.,alongSac);
      float shoulder=dot(nonPerturbedNormal,sunBeam)+skin*beam;
      float sideLight=smoothstep(-.592,.703,shoulder+.254*up);
      float thick=1./(.128+skin)-.886;
      vec3 path=exp(-thick*vec3(.694,1.067,1.472));
      float grain=.713+.696*diffuseColor.g+.291*diffuseColor.r;
      vec3 noon=mix(vec3(.773,1.,1.786),vec3(1.),uSea.z);
      vec3 gold=mix(vec3(.33,.193,.037),vec3(.643,.461,.039)*noon,fresh);
      vec3 fibre=mix(vec3(.308,.169,.036),vec3(.504,.421,.065),fresh);
      vec3 ochre=mix(fibre,gold,hollow)*(1.-joint*vec3(.49,.274,.361));
      float soft=mix(.312,.852,fresh);
      diffuseColor.rgb=mix(diffuseColor.rgb,ochre*grain,mix(soft*(.448+.384*sac),.931,hollow));
      vec3 wax=vec3(2.131,1.683,.728)*(.019+.981*path)*(.172+.556*sideLight+1.054*through);
      wax*=1.-.443*smoothstep(2.,16.,column);
      film=mix(film*.742,wax,hollow);
      float young=(.076+.924*fresh)*sunlight*(.557+.443*visibility);
      vec3 diffuseSky=vec3(.837,1.174,.917)*(.117+1.991*sideLight);
      ambient*=1.-.496*hollow;
      vec3 transmitted=mix(vec3(.231+.847*centre),path,hollow);
      ambient+=young*diffuseSky*transmitted;
      ambient+=vec3(.724,1.261,1.943)*(.076+.418*rim)*smoothstep(.643,.821,sky)*young*hollow;
      light*=1.-.817*hollow;
      light*=mix(1.,.87,sac);
    #else
      // Old stumps at the holdfast see a dimmer, diffuse sky.
      fresh=1.-smoothstep(.5,7.1,column);
      ambient+=sunlight*(.098+centre)*(.071+.929*fresh)*vec3(1.49,1.832,.96);
    #endif
  #endif
  light*=.743;
  ambient*=.68;
#else
  // A wrinkled film has a longer effective path near a fold.
  // Retain low-angle translucency from the entire sky hemisphere.
  float slant=(1.-eyeCos)/(.31+eyeCos);
  vec3 tint=exp(-slant*vec3(.212,.327,.553));
  float wrinkle=clamp(.74+1.04*(dot(normal,sunBeam)-dot(nonPerturbedNormal,sunBeam)),.28,1.32);
  film=tint*vec3(1.591,1.248,.623)*(.126+.774*back+.52*through+.27*through*through);
  film*=1.244-.316*wrinkle;
  #if defined(KELP_SHOOT) && defined(USE_MAP)
    float margin=smoothstep(.494,.537,abs(vMapUv.x-.5));
    float papilla=smoothstep(.503,.543,abs(vMapUv.x-.5));
    float membrane=1.-smoothstep(.93,7.38,column);
    // The clear extremities have very little pigment left. Towards
    // the stem the growing blade is thicker and absorbs more blue.
    vec3 green=vec3(.632,1.167,1.194);
    film*=mix(vec3(1.),green,membrane*(1.-through)*.413);
    // Shorter wavelengths from the open water reach upturned
    // ridges through the opposite face of a young sheet.
    float reveal=membrane*(.117+.883*max(-up,0.))*(.23+.77*visibility);
    ambient+=sunlight*vec3(.108,.467,1.426)*reveal;
    diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.643,.703,.515),papilla*.846);
    ambient+=sunlight*margin*vec3(.519,1.139,1.367)*(.079+.713*membrane*(.17+.83*visibility));
  #endif
  #ifndef STRAP
    // Thin new tissue also transmits the wide blue-green skylight.
    float young=(1.-smoothstep(.6,6.,column))*max(.0,-up);
    ambient+=sunlight*vec3(.194,.674,.782)*young*(.47+.53*eyeCos);
  #endif
#endif
#ifdef CHAMBER
  // The illuminated centre of the gas-filled sac has a short path
  // through the wall. Darken the limb, then pick up the sky in the
  // outermost rim. A solid shoulder gradually opens into thinner film.
  float body=smoothstep(.960,.965,vGrowth)*(1.-smoothstep(.970,.973,vGrowth));
  float joint=smoothstep(.9696,.9744,vGrowth);
  float core=pow(eyeCos,1.92);
  vec3 wall=vec3(1.673,1.281,.469)*(.071+.929*core)*(.57+.624*back+1.22*through);
  film=mix(film,wall,body);
  film=mix(film,vec3(1.432,1.188,.612)*(.282+.764*back+.53*through),joint);
  diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.246,.21,.044),.79*joint);
  ambient*=1.-body*.289;
  light*=1.-body*.32;
#elif defined(STRAP)
  float young=1.-smoothstep(.0001,.018,vGrowth);
  vec3 bud=vec3(.248,.212,.041)*(.914+.434*diffuseColor.g);
  diffuseColor.rgb=mix(diffuseColor.rgb,bud,young);
  film=mix(film,vec3(1.432,1.188,.612)*(.282+.764*back+.53*through),young);
  light*=1.-.257*young;
  ambient*=1.-.32*young;
#endif
// Bare sun reaches a high sheet more often than an old submerged
// one. At grazing angles cooler water surrounds the bright tissue.
float fertile=smoothstep(.02,.95,uZone.w);
float buried=fertile*smoothstep(1.,18.,column);
float sunlit=sunlight*visibility*directSun(-vViewPosition);
float sunPatch=mix(sunlight,sunlit,mix(.61,.729,fertile));
ambient*=mix(vec3(1.),vec3(1.02,.79,.814),fertile);
film*=mix(vec3(1.),vec3(1.029,.986,.71),fertile);
film*=1.-.134*buried;
light*=mix(vec3(1.),vec3(1.053,.853,.733),fertile);
light*=1.-.234*buried;
#ifndef STIPE
  // The thallus receives a diffuse sky through both faces. A broad
  // upward lobe is transmitted through the film even in cast shade.
  float skylight=sunlight*(.282+.648*max(.0,-up));
  float tissue=smoothstep(.012,.154,diffuseColor.g);
  vec3 scattered=vec3(1.177,.827,.46)*(.387+.274*tissue);
  ambient+=skylight*scattered*(1.-.76*visibility)*(.51+.49*eyeCos);
#endif
vec3 outgoingLight=diffuseColor.rgb*(ambient+sunlit*light+sunPatch*film);
// Wet tissue reflects a broad patch of water as well as the small
// direct solar glint. Suppress highlight aliasing on receding blades.
float detail=1.-smoothstep(2.,14.,distanceToEye);
float haze=sky*sky*(.163+.837*max(0.,sky));
vec3 glaze=vec3(.063,.091,.103)*(.047+haze)*(.236+rim*1.81);
vec3 glint=vec3(.278,.314,.257)*spec*(.613+.383*detail);
#ifdef CHAMBER
  // Broad overhead return above a softer band of dark water.
  float opening=smoothstep(.527,.811,sky);
  float varnish=.16+2.71*rim;
  glaze+=body*varnish*(.13+.87*opening)*vec3(.127,.151,.164);
  glint*=1.+.697*body;
#endif
// The edge of the refracted window rolls across the wet cuticle.
float window=smoothstep(.53,.864,sky);
float wrinkleGlint=.367+.633*max(0.,dot(normal,viewDir));
glaze+=vec3(.081,.161,.174)*window*(.043+.876*rim)*wrinkleGlint;
#if defined(KELP_SHOOT) && defined(STIPE) && defined(USE_MAP)
  // Oblique rays pick up a cool return from open water and a
  // narrow reflection of the broad sky, outside the pigmented wall.
  float sheen=.037+.527*rim;
  vec3 water=vec3(.074,.389,.571)*(.096+.54*sky);
  vec3 air=vec3(.508,.928,1.184)*window;
  glaze+=hollow*sheen*(water+air)*(.36+.64*fresh);
  glint*=1.+.791*hollow;
#endif
outgoingLight+=sunlight*glaze+sunlit*glint;
if(uFrame.y>0.) {
  vec3 point=-vViewPosition*mat3(viewMatrix);
  vec3 fromLamp=point-uEmitter;
  float direct=illumination(point)*min(2.4,9./(.31+dot(fromLamp,fromLamp)));
  #if defined(USE_SHADOWMAP) && NUM_SPOT_LIGHT_SHADOWS > 0
    SpotLightShadow lens;
    #pragma unroll_loop_start
    for ( int i = 0; i < NUM_SPOT_LIGHT_SHADOWS; i ++ ) {
      if(direct>0. && abs(spotLights[ i ].decay-${exponent})<.0001) {
        lens=spotLightShadows[ i ];
        direct*=poolShadow(spotShadowMap[ i ],1./lens.shadowMapSize,
          vSpotLightCoord[ i ],lens.shadowBias,spotLights[ i ].coneCos);
      }
    }
    #pragma unroll_loop_end
  #endif
  vec3 incident=-normalize(mat3(viewMatrix)*fromLamp);
  outgoingLight+=direct*(diffuseColor.rgb*max(.18,dot(normal,incident))+.004);
}
`

export function illuminateBlade(shader,name) {
  const stipe=name==='m07'||name==='m62'
  const chamber=name==='m62',strap=name==='m61'
  if(chamber || strap) {
    // This interpolant follows the authored growth line. Read it
    // before the current displaces the chamber and its blades.
    const tissue=chamber?'position.y':'length(position-_hinge.xyz)'
    shader.vertexShader='varying float vGrowth;\n'+shader.vertexShader.replace(
      '#include <begin_vertex>', '#include <begin_vertex>\nvGrowth='+tissue+';')
  }
  const source=shader.fragmentShader
  const first=source.indexOf('#include <lights_physical_fragment>')
  const last=source.indexOf('#include <opaque_fragment>')
  if(first<0 || last<first) throw new Error('Unexpected shading model')
  let kind=stipe?'#define STIPE\n':''
  if(chamber || strap) kind+=(chamber?'#define CHAMBER':'#define STRAP')+'\nvarying float vGrowth;\n'
  shader.fragmentShader=source.slice(0,first).replace('void main() {',
    kind+canopy+'\nvoid main() {')+sheet+source.slice(last)
}
