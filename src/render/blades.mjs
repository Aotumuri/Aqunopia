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
    // The pear and its supporting stipe share a texture. The chamber
    // occupies the fifth U repeat. The holdfast uses repeats below it.
    float sac=step(3.5,vMapUv.x);
    float hollow=sac*smoothstep(.177,.587,1.-vMapUv.y);
    float pigment=clamp(.476+.836*diffuseColor.g+.333*diffuseColor.r,.35,.976);
    float fresh=1.-smoothstep(.5,7.1,column);
    vec3 ochre=mix(vec3(.369,.218,.039),vec3(.55,.433,.146),fresh)*pigment;
    diffuseColor.rgb=mix(diffuseColor.rgb,ochre,sac*(.36+.423*hollow)*(.596+.404*fresh));
    vec3 wax=vec3(1.237,1.136,.491)*(.081+.931*pow(skin,1.81))*(.756+.582*back+1.331*through);
    // The exposed older floats have thicker, darker walls than
    // a young chamber at the water table.
    wax*=1.-.462*smoothstep(2.,16.,column);
    film=mix(film,wax,hollow);
    // The sac also catches the diffuse Snell window on its far wall.
    // Keep its rim dark. A young branchlet receives the same return.
    float glow=(.098+centre)*(.071+.929*fresh);
    float shoulder=.41+.58*smoothstep(-.778,.369,up);
    ambient+=sunlight*glow*mix(vec3(1.49,1.832,.96),vec3(1.34,1.778,1.232)*shoulder,hollow);
    float band=smoothstep(.619,.824,sky)*hollow*(.2+rim);
    ambient+=band*vec3(.284,.62,1.59)*sunlight;
    float joint=smoothstep(.873,.993,1.-vMapUv.y);
    diffuseColor.rgb*=1.-.541*joint*hollow;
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
