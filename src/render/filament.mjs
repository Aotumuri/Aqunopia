// Resolve a taper narrower than the spacing between pixel samples.
// Reconstruct the centre of each ring before applying the bone weights.
// The same section, bank and depth determine both projected widths.
const expand=`
float distanceAlong=clamp((-.292-position.x)/1.076,0.,1.);
float y=.006+.016*sin(distanceAlong*7.);
float z=.037*distanceAlong*distanceAlong+.011*distanceAlong*sin(distanceAlong*10.);
vec3 restRadius=vec3(0.,position.y-y,position.z-z);
mat3 deform=mat3(modelViewMatrix)*mat3(skinMatrix);
vec3 radial=deform*restRadius;
vec3 centre=(modelViewMatrix*vec4(transformed,1.)).xyz-radial;
float focal=uFocal/max(.024,-centre.z);
vec2 slope=centre.xy/max(.024,-centre.z);
vec3 along=deform[0];
vec2 normalToLine=along.xy+slope*along.z;
normalToLine=vec2(-normalToLine.y,normalToLine.x)/max(.0001,length(normalToLine));
float projected=focal*length(radial);
float padding=.674*(1.-smoothstep(1.275,3.16,projected));
float gain=1.+padding/max(.001,projected);
transformed+=mat3(skinMatrix)*restRadius*(gain-1.);
vFilament=vec3(dot(radial.xy+slope*radial.z,normalToLine)*gain*focal,projected,padding);
`

const coverage=`
#ifdef USE_COLOR_ALPHA
outgoingLight*=vColor.a;
#endif
float halfWidth=vFilament.y;
float cover=min(2.*halfWidth,.5+halfWidth-abs(vFilament.x));
diffuseColor.a=mix(1.,clamp(cover,0.,1.),smoothstep(.0,.465,vFilament.z));
#include <opaque_fragment>
`

export function filament(shader) {
  const varying='varying vec3 vFilament;\n'
  shader.vertexShader=varying+'uniform float uFocal;\n'+shader.vertexShader
    .replace('#include <skinning_vertex>','#include <skinning_vertex>\n'+expand)
  shader.fragmentShader=varying+shader.fragmentShader
    .replace('#include <opaque_fragment>',coverage)
}
