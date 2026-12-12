// Wet tissue with thin translucent layers. Sample rest coordinates so
// microscopic inclusions travel with their own part of a bending surface.
const passing=`
varying vec3 vRest;
`
const medium=`
vec3 V=normalize(vViewPosition);
float mu=clamp(abs(dot(V,normal)),0.,1.);
float border=pow(1.-mu,2.35);
float shade=1.;
#ifdef USE_COLOR_ALPHA
  shade=.24+.76*vColor.a;
#endif
vec2 uvw=vec2(vRest.x+.367*vRest.y,vRest.z-.517*vRest.y);
vec4 cells=texture(uAtlas,uvw*4.91);
vec4 pores=texture(uAtlas,uvw*1.56);
float glow=.27*cells.g+.22*pores.a+.51*pores.r;
float light=dot(outgoingLight,vec3(.233,.667,.1));
float exposure=light/(light+.326);
vec3 scatter=mix(vec3(.039,.173,.29),vec3(.413,.391,.524),pores.g);
`
const envelope=`
float radius=length(vRest.xz);
float edge=smoothstep(.318,.371,radius);
float grainPeak=pow(smoothstep(.641,.983,cells.a),2.);
float point=length(fwidth(vRest))*298.;
float grains=mix(grainPeak,.037,smoothstep(.24,1.2,point));
vec3 reflection=reflectedLight.directSpecular+reflectedLight.indirectSpecular;
vec3 transmitted=mix(scatter,vec3(.314,.093,.106),.52*edge);
vec3 tint=mix(vec3(.047,.147,.176),vec3(.204,.393,.462),pores.r);
vec3 shine=reflection/(vec3(.082)+reflection);
outgoingLight=(transmitted*(.118+.42*border)+tint*(.398*glow+.051))*exposure;
outgoingLight+=vec3(.12,.325,.4)*border*(.061+.691*exposure);
outgoingLight+=shine*vec3(.27,.38,.43)*(.33+.31*mu);
outgoingLight+=vec3(.077,.461,.586)*(.002+.011*edge+.029*border+.41*grains*exposure);
diffuseColor.a=clamp((.079+.113*glow+.196*edge+.41*border+.106*grains)*(.74+.317*shade),.06,.63);
`
const veil=`
float curl=1.-mu;
vec3 body=diffuseColor.rgb*vec3(.297,.203,.297);
outgoingLight=shade*(body*(.79+.57*glow)*(.019+.621*exposure)+scatter*(.107+.47*border)*exposure);
outgoingLight+=vec3(.059,.321,.475)*(.008+.035*curl);
diffuseColor.a=clamp(.229+.289*curl+.286*glow,.17,.689);
`
const filaments=`
float pigment=clamp(diffuseColor.r*1.21-diffuseColor.b*.394,0.,1.);
vec3 tint=mix(vec3(.139,.281,.402),vec3(.471,.169,.084),pigment);
outgoingLight=tint*(.047+.37*exposure)*(.35+.77*glow+.39*border)*shade;
outgoingLight+=vec3(.048,.427,.643)*(.015+.021*border);
diffuseColor.a=.4+.316*mu+.12*glow;
`
const core=`
vec3 reflected=reflectedLight.directSpecular+reflectedLight.indirectSpecular;
outgoingLight=diffuseColor.rgb*vec3(.53,.341,.402)*(.44+.81*glow)*shade*(.076+.76*exposure);
outgoingLight+=reflected/(vec3(.52)+reflected)*vec3(.136,.161,.208)*shade;
`

export function gelatin(m,shader) {
  const fields={m30:core,m31:filaments,m32:veil,m33:envelope}
  shader.vertexShader=passing+shader.vertexShader.replace('#include <begin_vertex>',
    '#include <begin_vertex>\nvRest=position;')
  shader.fragmentShader=passing+shader.fragmentShader.replace('#include <opaque_fragment>',
    medium+fields[m.name]+'\n#include <opaque_fragment>')
}
