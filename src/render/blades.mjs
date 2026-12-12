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
float sunlight=uSea.y*exp(-.028*column);
float facing=dot(normal,sunBeam);
float broad=max(0.,(normal*mat3(viewMatrix)).y*.31+.67);
float gloss=roughnessFactor*roughnessFactor;
float spec=pow(max(.0,dot(reflect(-viewDir,normal),sunBeam)),max(6.,1.36/(gloss*gloss)));
float sky=max(0.,(reflect(-viewDir,normal)*mat3(viewMatrix)).y);
float rim=pow(1.-clamp(dot(viewDir,normal),0.,1.),4.);
vec3 diffuseSky=vec3(.153,.259,.263)*(.55+.45*broad)*(.076+.924*sunlight);
vec3 lit=vec3(.917,1.03,.865)*(.052+max(0.,facing)*.718);
vec3 scattered=vec3(1.51,1.47,.73)*(.139+.788*max(.0,-facing)+.671*beam*beam);
#ifdef STIPE
  scattered=vec3(.284,.187,.096)*(.35+.52*beam);
#endif
vec3 outgoingLight=diffuseColor.rgb*(diffuseSky+sunlight*(lit*visibility+scattered*(.63+.37*visibility)));
outgoingLight+=sunlight*(vec3(.073,.097,.105)*(.115+sky*sky)*(.46+rim)+vec3(.181,.207,.176)*visibility*spec);
if(uFrame.y>0.) {
  float cone=-dot(viewDir,mat3(viewMatrix)*uForward);
  float direct=smoothstep(.813,.987,cone)*min(3.15,10./(.31+distanceToEye*distanceToEye));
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
