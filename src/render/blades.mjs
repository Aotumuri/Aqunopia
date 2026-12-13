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
float rim=pow(1.-clamp(dot(viewDir,normal),0.,1.),4.);
vec3 diffuseSky=vec3(.167,.313,.337)*(.54+.46*broad)*(.079+.921*sunlight);
float transmitted=beam*beam;
float shoulder=pow(1.-abs(clamp(facing,-1.,1.)),2.);
vec3 lit=vec3(.917,1.03,.865)*(.052+max(0.,facing)*.718);
// Light arriving through a thin blade follows the back-facing wrinkles.
// A float has a longer path through its sides. Its warm centre transmits
// more than the dark rim when seen against the surface.
vec3 scattered=vec3(1.67,1.27,.53)*(.141+.872*max(.0,-facing)+.693*transmitted);
#ifdef STIPE
  float through=pow(max(0.,dot(normal,viewDir)),1.7);
  scattered=vec3(1.82,1.35,.314)*(.14+.09*shoulder+through*(.238+1.96*transmitted));
  lit*=.83;
#else
  scattered*=1.-.29*rim;
#endif
vec3 outgoingLight=diffuseColor.rgb*(diffuseSky+sunlight*(lit*visibility+scattered*(.56+.44*visibility)));
outgoingLight+=sunlight*(vec3(.073,.097,.105)*(.115+sky*sky)*(.46+rim)+vec3(.181,.207,.176)*visibility*spec);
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
