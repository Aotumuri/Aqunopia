// Fixed rock. A colony crosses adjoining ledges at one metric scale.
// Use the same projections for colour and the two components of slope.
// Maps are tileable and their frequencies close at the rebasing seam.
const stain=`
vec3 rindSite=uEye-vViewPosition*mat3(viewMatrix);
vec3 outcrop=normalize(vNormal)*mat3(viewMatrix);
vec3 weight=outcrop*outcrop;
weight*=weight;
weight/=max(.0001,dot(weight,vec3(1.)));
vec3 rindUV=cycles(1.784)*rindSite;
vec3 rock=weight.x*texture2D(map,rindUV.zy).rgb
  +weight.y*texture2D(map,rindUV.xz).rgb+weight.z*texture2D(map,rindUV.xy).rgb;
vec2 fleckUV=(rindSite.xz+rindSite.y*vec2(.5,-.25))*2.25;
vec4 specks=texture2D(uAtlas,fleckUV);
vec4 veil=texture2D(uAtlas,fleckUV*.125);
float streak=smoothstep(.341,.719,.487*veil.g+.356*veil.r+.157*specks.a);
vec3 patina=mix(vec3(.178,.153,.093),vec3(.647,.724,.381),specks.g);
rock=mix(rock,patina*dot(rock,vec3(.599,1.3,.329)),streak*.788);
diffuseColor.rgb*=rock*(.461+.612*specks.r+.289*specks.a);
`

const relief=`
vec2 zy=texture2D(normalMap,rindUV.zy).rg*2.-1.;
vec2 xz=texture2D(normalMap,rindUV.xz).rg*2.-1.;
vec2 xy=texture2D(normalMap,rindUV.xy).rg*2.-1.;
vec3 slope=weight.x*vec3(0.,zy.y,zy.x)+weight.y*vec3(xz.x,0.,xz.y)
  +weight.z*vec3(xy,0.);
slope-=outcrop*dot(outcrop,slope);
normal=normalize(normal+mat3(viewMatrix)*slope*normalScale.x*faceDirection);
`

export function rind(shader) {
  shader.fragmentShader=shader.fragmentShader
    .replace('#include <map_fragment>',stain)
    .replace('#include <normal_fragment_maps>',relief)
}
