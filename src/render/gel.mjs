// Wet tissue with thin translucent layers. Sample rest coordinates so
// microscopic inclusions travel with their own part of a bending surface.
const passing=`
varying vec3 vRest;
varying float vVariant;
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
float dye=.5+.5*sin(47.3*vVariant);
vec3 scatter=mix(vec3(.039,.173,.29),vec3(.413,.391,.524),pores.g);
vec3 tissueColor=mix(vec3(.67,1.06,1.34),vec3(1.113,.98,.83),dye);
vec3 phosphor=mix(vec3(.069,.646,.712),vec3(.086,.318,.791),dye);
`
// The marginal organs and the translucent tissue share a slow excitation
// wave. Let it decay along the rim, leaving most of the body unlit.
const impulse=`
float angle=atan(vRest.z,vRest.x+.00001);
float sector=.5+.5*cos(3.*angle+vVariant*38.61);
float response=.19+.81*sector*sector;
float gate=.5+.5*cos(uFrame.x*(1.517+.37*dye)+vVariant*69.7+1.39*sin(angle+vVariant));
float excited=response*(.071+.723*pow(gate,4.))*(1.-.756*exposure);
`
const envelope=impulse+`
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
float band=smoothstep(.254,.357,radius)*(1.-smoothstep(.024,.119,abs(vRest.y)));
float flicker=.27+.73*smoothstep(.33,.71,cells.r);
float rib=pow(.5+.5*cos(16.*angle+.17*pores.g),5.);
outgoingLight+=phosphor*band*(.023+.19*excited)*(.19+.663*rib+flicker*.31);
diffuseColor.a=opacity*clamp((.079+.113*glow+.196*edge+.41*border+.106*grains)*(.74+.317*shade),.06,.63);
`
const veil=`
float curl=1.-mu;
vec3 body=diffuseColor.rgb*vec3(.297,.203,.297)*tissueColor;
outgoingLight=shade*(body*(.79+.57*glow)*(.019+.621*exposure)+scatter*(.107+.47*border)*exposure);
outgoingLight+=vec3(.059,.321,.475)*(.008+.035*curl);
diffuseColor.a=opacity*clamp(.229+.289*curl+.286*glow,.17,.689);
`
const filaments=`
float pigment=clamp(diffuseColor.r*1.21-diffuseColor.b*.394,0.,1.);
vec3 tint=mix(vec3(.139,.281,.402),vec3(.471,.169,.084),pigment);
outgoingLight=tint*(.047+.37*exposure)*(.35+.77*glow+.39*border)*shade;
outgoingLight+=vec3(.048,.427,.643)*(.015+.021*border);
diffuseColor.a=opacity*(.4+.316*mu+.12*glow);
`
const core=impulse+`
vec3 reflected=reflectedLight.directSpecular+reflectedLight.indirectSpecular;
outgoingLight=diffuseColor.rgb*tissueColor*vec3(.53,.341,.402)*(.44+.81*glow)*shade*(.076+.76*exposure);
outgoingLight+=reflected/(vec3(.52)+reflected)*vec3(.136,.161,.208)*shade;
float point=smoothstep(.27,.35,length(vRest.xz));
outgoingLight+=phosphor*point*(.039+.96*excited)*(.33+.79*glow);
`

// Far from the lens a single unrigged mesh stands in for all four
// tissues. Use the instance channels for beat, effort and coverage. Preserve
// the authored vertex colours for shading, independent of motion.
const distant=`
varying vec3 vDye;
varying float vCoverage;
`
const pulse=`
#include <begin_vertex>
vDye=color.rgb;
float phase=instanceColor.r;
float effort=instanceColor.g;
float beat=phase*6.2831853;
vCoverage=instanceColor.b;
float lean=-.146*effort+.048*sin(beat+.37);
float r=length(position.xz);
float skirt=smoothstep(.126,.368,r);
float delay=.064*skirt+.141*max(-position.y,0.);
float cycle=fract(phase-delay);
float squeeze=smoothstep(0.,.289,cycle)*(1.-smoothstep(.289,.837,cycle));
float fold=(squeeze-.207)*(.84+.23*effort)*skirt;
transformed.xz*=1.-.208*fold;
transformed.y-=.081*fold;
float tail=max(-position.y,0.);
transformed.x+=tail*(.068*sin(beat-tail*4.51)-.133*effort);
transformed.z+=tail*.108*cos(beat-3.61*tail+position.x*6.);
transformed.xy=mat2(cos(lean),sin(lean),-sin(lean),cos(lean))*transformed.xy;
`
const pelagic=`
float mu=clamp(abs(dot(normalize(vViewPosition),normal)),0.,1.);
float border=pow(1.-mu,2.35);
float light=dot(outgoingLight,vec3(.233,.667,.1));
float exposure=light/(light+.326);
if(vDye.b>.69) {
  outgoingLight=vec3(.108,.236,.341)*(.016+exposure*(.461+.837*border)+.093*border);
  diffuseColor.a=.241+.43*border;
} else {
  outgoingLight=mix(vec3(.066,.113,.177),vec3(.329,.093,.071),vDye.r)*(.106+.68*exposure);
  diffuseColor.a=vDye.r>.79?.826:.678;
}
diffuseColor.a*=vCoverage;
#include <opaque_fragment>
`

export function gelatin(m,shader) {
  if(m.name==='m34') {
    shader.vertexShader=distant+shader.vertexShader.replace('#include <begin_vertex>',pulse)
    shader.fragmentShader=distant+shader.fragmentShader
      .replace('#include <color_fragment>','diffuseColor.rgb=vDye;')
      .replace('#include <opaque_fragment>',pelagic)
    return
  }
  const fields={m30:core,m31:filaments,m32:veil,m33:envelope}
  shader.vertexShader=passing+shader.vertexShader.replace('#include <begin_vertex>',
    '#include <begin_vertex>\nvRest=position;vVariant=length(modelMatrix[0].xyz);')
  shader.fragmentShader=passing+shader.fragmentShader.replace('#include <opaque_fragment>',
    medium+fields[m.name]+'\n#include <opaque_fragment>')
}
