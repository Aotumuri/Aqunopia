// Use the local axes and phases baked at the knots of a 152 square
// grid in the corner of the normal map. The teeth
// stay in place as the eye moves over the crown. Blend four neighbouring
// patches. Phase and pitch vary, even where the wall runs straight.
const calcite=`
#include <normal_fragment_maps>
vec2 skin=vNormalMapUv;
vec2 du=dFdx(skin),dv=dFdy(skin);
float texels=1024.*max(length(du),length(dv));
float closeUp=1.-smoothstep(.312,1.15,texels);
float lower=smoothstep(.371,.447,length(skin-.5));
if(closeUp>0.) {
  vec2 cell=skin*152.;
  vec2 tile=floor(cell);
  vec2 f=cell-tile;
  vec2 weight=f*f*(3.-2.*f);
  vec2 relief=vec2(0.);
  float blades=0.;
  vec4 grit=textureGrad(uAtlas,skin*8.71,du*8.71,dv*8.71);
  for(int i=0;i<4;i++) {
    vec2 corner=vec2(i&1,i>>1);
    vec2 h=tile+corner;
    vec3 knot=texelFetch(normalMap,ivec2(h),0).rgb;
    vec2 tangent=knot.rg*2.-1.;
    vec2 axis=tangent*inversesqrt(max(dot(tangent,tangent),.001));
    vec2 w=mix(1.-weight,weight,corner);
    float phase=(4.76*abs(axis.x)+22.31)*dot(axis,f-corner)+knot.z*6.283185;
    blades+=w.x*w.y*cos(phase);
    relief+=w.x*w.y*sin(phase)*axis;
  }
  float tooth=closeUp*(1.-.887*lower);
  float crust=(lower+.221)*smoothstep(.491,.827,grit.r+.414*(grit.a-.5));
  diffuseColor.rgb*=1.+tooth*(.258*blades)+closeUp*(.271*(grit.a-.5)+.097*(grit.g-.5)-.469*crust);
  vec2 rough=closeUp*(.152+.223*lower)*(grit.ag-.5)+.393*tooth*relief;
  normal=normalize(normal+tbn*vec3(rough,0.));
  roughnessFactor=clamp(roughnessFactor+tooth*(.067*blades-.087)+.266*crust*closeUp,.41,.84);
}
`

export function meander(shader) {
  shader.fragmentShader=shader.fragmentShader.replace('#include <normal_fragment_maps>',calcite)
}
