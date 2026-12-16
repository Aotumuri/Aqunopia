// xyz returns the out-of-plane displacement and its two derivatives.
// Evaluate both streamed and reduced fans in packed mesh coordinates.
export const fanCurrent=`
vec3 fanWarp(vec3 axis, vec2 origin, float seconds) {
  vec2 root=origin*.001533980788;
  float h=max(0.,axis.y);
  float phase=dot(root,vec2(323.,119.))+.827*seconds+axis.x*1.9+1.98*h;
  float angle=.061*sin(phase)+.028*sin(1.37*seconds+dot(root,vec2(-98.,261.)));
  return vec3(h*h*angle,.1159*h*h*cos(phase),h*(2.*angle+.12078*h*cos(phase)));
}`

export const polypTissue=`
vec3 V=normalize(vViewPosition)*mat3(viewMatrix);
vec3 N=normal*mat3(viewMatrix);
float h=max(0.,uSea.x+(vViewPosition*mat3(viewMatrix)).y);
float sky=clamp(.54+.44*N.y,0.,1.);
float rim=1.-max(0.,dot(normal,normalize(vViewPosition)));
float back=max(0.,dot(-N,uSun));
float sun=uSea.y*exp(-.036*h);
float lightSide=smoothstep(-.51,.28,dot(vCalyx.xyz,uSun));
float flood=smoothstep(.811,.993,dot(-V,uForward))*uFrame.y;
float lit=mix(lightSide,smoothstep(-.47,.25,dot(vCalyx.xyz,V)),flood);
// A cup faces out of the opaque branch. The thin arms admit
// counterlight above that horizon, even on the shaded side.
float face=clamp(.5+.5*vCalyx.y,0.,1.);
float fill=.42+.29*face+.272*lit;
float veil=(.081+.092*sky+.123*back+.231*rim*rim)*sun;
outgoingLight*=vec3(.944,.873,1.024)*fill;
outgoingLight+=diffuseColor.rgb*vec3(.871,.943,1.)*veil;
outgoingLight*=vCalyx.w;
#include <opaque_fragment>
`

export const fanTissue=`
vec3 N=normal*mat3(viewMatrix);
vec3 V=normalize(vViewPosition)*mat3(viewMatrix);
float h=max(0.,uSea.x+(vViewPosition*mat3(viewMatrix)).y);
float back=pow(max(0.,dot(-V,uSun)),3.);
float edge=1.-max(0.,dot(normalize(vViewPosition),normal));
float facing=max(0.,dot(N,uSun));
float sky=clamp(.47+.51*N.y,0.,1.);
float aloft=.5+.5*reflect(-V,N).y;
float sun=uSea.y*exp(-.037*h);
float scatter=(.053+.224*facing+.128*sky+.36*back*edge)*sun;
float recovery=smoothstep(.823,.982,dot(-V,uForward))*uFrame.y;
vec3 down=mix(vec3(.61,.88,1.),vec3(1.),max(recovery,exp(-.06*h)));
outgoingLight*=down;
outgoingLight+=diffuseColor.rgb*vec3(.957,.667,.527)*scatter
  +vec3(.014,.027,.031)*sun*aloft*aloft*edge*edge;
#include <opaque_fragment>
`
