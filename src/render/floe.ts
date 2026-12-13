import { optics, uniforms } from './water.ts'

// The packed footprint and the visible underside use the same vertices.
// Interpolate optical thickness across a plate, thinning at open edges.
export const coverVS=`
precision highp float;
layout(location=0) in vec3 point;
layout(location=2) in vec3 albedo;
layout(location=3) in vec3 info;
uniform mat4 modelMatrix;
uniform vec3 uPack;
out float weight;
void main() {
  vec2 p=point.xz+modelMatrix[3].xz;
  gl_Position=vec4(2.*(p*uPack.z+uPack.xy)-1.,0.,1.);
  weight=clamp(.23+.29*albedo.r+info.y*2.1-.17*smoothstep(.94,1.,info.z)*(1.-albedo.b),0.,.981);
}`
export const coverFS=`
precision highp float;
in float weight;
out vec4 pixel;
void main(){pixel=vec4(weight,0.,0.,1.);}`

export const floeVS=`
${uniforms}
layout(location=0) in vec3 point;
layout(location=1) in vec3 normal;
layout(location=2) in vec3 albedo;
layout(location=3) in vec3 info;
uniform mat4 modelMatrix,projectionMatrix,viewMatrix;
out vec3 pointIce,cap,colorIce;
out vec2 crust;
void main(){
  pointIce=vec3(point.x+modelMatrix[3].x,depth+point.y,point.z+modelMatrix[3].z);
  cap=normal;
  colorIce=albedo;
  crust=info.yz;
  gl_Position=projectionMatrix*viewMatrix*vec4(pointIce,1.);
}`

export const floeFS=`
${uniforms}
${optics}
uniform float uFrazil;
uniform sampler2D uFrazilData;
in vec3 pointIce,cap,colorIce;
in vec2 crust;
out vec4 pixel;

void main() {
  float d=length(pointIce);
  vec3 dir=pointIce/max(.0001,d);
  vec2 site=pointIce.xz+uEye.xz;
  float h=crust.x;
  vec2 uv=site+vec2(.786,-.47)*(pointIce.y-depth);
  vec4 bank=texture(uAtlas,uv*cycles(.047));
  vec4 haze=texture(uAtlas,(uv+.183*bank.gr)*cycles(.273));
  vec4 cracks=texture(uAtlas,(uv+.062*haze.rg)*cycles(.618));
  vec4 speck=texture(uAtlas,(uv+.023*cracks.gr)*cycles(1.074));
  vec4 glaze=texture(uAtlas,(uv+.011*speck.gr)*cycles(3.071));
  float lead=smoothstep(.921,1.003,crust.y)*(1.-colorIce.b);
  float chip=step(1.1,crust.y);
  float edge=smoothstep(.736,.94,haze.b)*smoothstep(.453,.851,glaze.g);
  float rush=smoothstep(.61,.83,.52*bank.r+.31*haze.g+.27*cracks.r);
  float flake=smoothstep(.56,.793,speck.g*.47+glaze.a*.329+cracks.g*.262);
  float crack=smoothstep(.74,.994,cracks.b)*smoothstep(.41,.78,haze.r);
  float milky=.354*bank.g+.28*haze.r+.23*cracks.r+.18*speck.g+.069*glaze.a;
  float detail=uFrazil*(1.-smoothstep(5.,24.,d))*(.21+.343*bank.g+.13*haze.r);
  vec3 facets=vec3(0.);
  float volume=0.;
  if(uFrazil>0.) {
    vec2 off=dir.xz*max(.053,h)/max(.29,dir.y);
    vec2 here=uv*cycles(.291)+vec2(-uv.y,uv.x)*cycles(.109);
    vec2 layer=here+.074*(haze.gr-.5);
    float front=texture(uFrazilData,layer+.006*speck.gr).r;
    float inside=texture(uFrazilData,layer+.117*off+.006*cracks.rg).g;
    float scars=texture(uFrazilData,layer+.21*off).b;
    facets=(vec3(front,inside,scars)-vec3(.46,.56,.42))*detail;
    volume=(.77*facets.r+.579*facets.g+.974*facets.b)*(.73+cracks.g*.57);
  }
  float interior=opacityAt(pointIce.xz,.76);
  float nearGap=opacityAt(pointIce.xz,2.36);
  float aperture=clamp(.46*lead+.53*max(0.,.846-interior)+.33*max(0.,.917-nearGap),0.,1.);
  float haloEdge=aperture*aperture;
  float density=clamp(.42*colorIce.r+2.41*h+.46*milky-.47*aperture-.083*edge+.064*flake+.167*volume,.16,1.34);
  vec3 n=normalize(cap+vec3(haze.gr-.5,0.).xzy*.173+vec3(cracks.rg-.5,0.).xzy*.29+
    vec3(speck.rg-.5,0.).xzy*.41+vec3(glaze.ar-.5,0.).xzy*.118);
  n=normalize(n+vec3(facets.r-facets.b,0.,facets.g+facets.b)*.617);
  if(dot(n,dir)>0.) n=-n;
  vec3 light=mix(uSun,uLunar.xyz,uMoon.w);
  float facing=max(0.,-dot(n,light));
  float alignment=clamp(dot(dir,light),0.,1.);
  float glint=pow(alignment,26.);
  float halo=pow(alignment,3.);
  float fresnel=pow(1.-max(.0,dot(-dir,n)),3.);
  float scatter=clamp(.33*milky+.21*haze.g+.13*crack+.43*flake+.069*chip+.519*volume,.0,1.);
  vec3 tint=mix(vec3(.02,.177,.282),vec3(.39,.78,.836),scatter);
  vec3 clear=exp(-density*vec3(2.531,1.415,1.163));
  float power=.76+.93*facing+1.36*halo+1.96*glint;
  vec3 bottom=tint*clear*power*(.781+.47*haze.g+.249*cracks.r-.159*crack);
  bottom+=vec3(.047,.116,.119)*(.17*lead+.47*edge+.33*flake+.17*chip);
  bottom=mix(bottom,vec3(.091,.14,.089)*(.29+.74*glaze.g),rush*.61*colorIce.g);
  bottom*=clamp(1.+.6*volume+.87*facets.b,.33,1.93);
  vec3 glow=vec3(.39,.85,.941)*(.102*edge+.065*chip+.04*lead+.047*crack);
  vec3 ice=(bottom+glow*(.37+alignment))*(1.-fresnel*.48);
  float thin=1.-smoothstep(.37,.78,density);
  ice+=vec3(.034,.316,.477)*(haloEdge+.26*thin)*(.88+.37*halo+.31*volume);
  ice+=vec3(.037,.116,.287)*pow(max(0.,aperture),.76)*(.416+haze.g);
  ice*=mix(vec3(1.),vec3(1.57,1.027,.79),uSea.z);
  ice*=day*(1.-.81*uMoon.w)+vec3(.096,.158,.223)*uMoon.w;
  float lamp=uFrame.y*smoothstep(.79,.997,dot(dir,uForward))/(1.+d*d*.049);
  ice+=vec3(.74,.881,.883)*lamp*(.181+.49*scatter+.14*chip+.16*fresnel);
  vec3 clarity=exp(-vec3(.058,.033,.023)*d*(.8+uSea.w*.78));
  vec3 c=mix(seaHue(dir),ice,clarity*(1.-smoothstep(54.,99.,d)));
  pixel=vec4(grade(c+shafts(dir,d)+lampHaze(dir,d),dir),1.);
}`
