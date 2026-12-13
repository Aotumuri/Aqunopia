import { shaftTint, sunLimit, sunbeams } from './sunbeams.ts'
import { volumeSampling } from './volume.ts'

// A low-frequency lobe from suspended particles supplements the tightly
// localized analytic lights. Integrate only as far as the first opaque
// surface. The packed fourth channel keeps a near wall from borrowing
// the brightness of a more distant column of water.
export const scatterFS=`
precision highp float;
uniform highp sampler2D uDepth;
uniform sampler2D uAtlas;
uniform vec3 uEye;
uniform vec3 uForward,uRight,uUp;
uniform vec2 uScale;
uniform float uFar;
uniform vec4 uSea,uFrame;
${volumeSampling}
${sunbeams}
in vec2 uv;
out vec4 pixel;
vec3 indirectLight(vec3 dir, float distanceToHit){
  vec3 stepRay=dir*distanceToHit/20.;
  vec3 start=(stepRay*.5-uGridOrigin)*uGridScale;
  vec3 stride=stepRay*uGridScale;
  vec3 total=vec3(0.);
  vec3 trans=vec3(1.);
  vec3 falloff=exp(-vec3(.0157,.00861,.00771)*(.84+.74*uSea.w)*length(stepRay));
  for(int i=0;i<20;i++) {
    vec3 p=start+stride*float(i);
    vec3 samplePosition=uEye+stepRay*(float(i)+.5);
    vec2 basin=samplePosition.xz+samplePosition.y*vec2(.75,-.25);
    vec4 tide=textureLod(uAtlas,basin*(41./4096.)+vec2(uFrame.x*.00036,0.),1.74);
    float density=.43+.72*tide.b+.419*tide.g;
    total+=texture(uGrid,p).rgb*trans*density;
    trans*=falloff;
  }
  float gather=1.-exp(-.086*distanceToHit);
  vec3 scatter=total*length(stepRay)*(.046+.019*uSea.w)*gather;
  return 1.21*scatter/(1.21+scatter);
}
void main(){
  vec3 view=uForward+uRight*(uv.x*uScale.x)+uUp*(uv.y*uScale.y);
  vec3 dir=normalize(view);
  if(uGridScale.x<=0.) {
    // Do not clip a whole low resolution ray to a single fine leaf.
    // Store cumulative light at four distances along the column.
    pixel=sqrt(shaftsThroughWater(dir,${sunLimit}.));
    return;
  }
  float z=texture(uDepth,.5+.5*uv).r;
  float eye=.052*uFar / max(.052,uFar-z*(uFar-.052));
  float distanceToHit=min(eye*length(view),uFrame.z*1.21);
  vec3 scatter=indirectLight(dir,distanceToHit);
  if(uSkylight>0.) scatter+=${shaftTint}*shaftsThroughWater(dir,distanceToHit).w;
  pixel=vec4(sqrt(max(vec3(0.),scatter)),sqrt(eye/uFar));
}
`

export const integrate=`
uniform highp int uScattering;
uniform vec4 uZone;
uniform sampler2D uScatter;
vec3 shaftProfile(vec2 p,float fraction) {
  vec4 sums=texture(uScatter,p);
  sums*=sums;
  // Linear interpolation between the 4th, 9th, 17th and 28th samples.
  float t=28.*fraction;
  vec4 weight=clamp((t-vec4(0.,4.,9.,17.))/vec4(4.,5.,8.,11.),0.,1.);
  return ${shaftTint}*dot(sums,weight-vec4(weight.yzw,0.));
}
vec3 volumeLight(vec2 p, float z) {
  ivec2 size=textureSize(uScatter,0);
  vec2 q=p*vec2(size)-.5;
  ivec2 base=ivec2(floor(q));
  vec2 f=fract(q);
  vec3 color=vec3(0.);
  float weight=.000002;
  for(int i=0;i<4;i++) {
    ivec2 delta=ivec2(i&1,i>>1);
    vec4 samplePoint=texelFetch(uScatter,clamp(base+delta,ivec2(0),size-1),0);
    float sampleDepth=samplePoint.a*samplePoint.a*uFar;
    float diff=(sampleDepth-z)/(.27+.086*z);
    vec2 w=mix(1.-f,f,vec2(delta));
    float confidence=w.x*w.y/(1.+diff*diff);
    if(diff>0.) confidence/=1.+diff*diff;
    weight+=confidence;
    color+=samplePoint.rgb*samplePoint.rgb*confidence;
  }
  return color/weight;
}
`
