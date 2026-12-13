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
float broad=max(0.,(normal*mat3(viewMatrix)).y*.31+.67);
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
#endif
float sunPatch=sunlight*(.39+.61*visibility);
vec3 outgoingLight=diffuseColor.rgb*(ambient+sunlight*light*visibility+sunPatch*film);
// Wet tissue reflects a broad patch of water as well as the small
// direct solar glint. Suppress highlight aliasing on receding blades.
float detail=1.-smoothstep(2.,14.,distanceToEye);
float haze=sky*sky*(.163+.837*max(0.,sky));
vec3 glaze=vec3(.063,.091,.103)*(.047+haze)*(.236+rim*1.81);
vec3 glint=vec3(.278,.314,.257)*visibility*spec*(.613+.383*detail);
outgoingLight+=sunlight*(glaze+glint);
if(uFrame.y>0.) {
  float direct=flood(-viewDir*mat3(viewMatrix))*min(2.4,9./(.31+distanceToEye*distanceToEye));
  outgoingLight+=direct*(diffuseColor.rgb*max(.18,dot(normal,viewDir))+.004);
}
`

export function illuminateBlade(shader,stipe) {
  const source=shader.fragmentShader
  const first=source.indexOf('#include <lights_physical_fragment>')
  const last=source.indexOf('#include <opaque_fragment>')
  if(first<0 || last<first) throw new Error('Unexpected shading model')
  const kind=stipe?'#define STIPE\n':''
  shader.fragmentShader=source.slice(0,first).replace('void main() {',
    kind+'#include <shadowmask_pars_fragment>\nvoid main() {')+sheet+source.slice(last)
}
