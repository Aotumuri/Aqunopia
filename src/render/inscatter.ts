import { sunLimit, sunbeams } from './sunbeams.ts'
import { volumeSampling } from './volume.ts'

// A low-frequency lobe from suspended particles supplements the tightly
// localized analytic lights. Integrate only as far as the first opaque
// surface. The packed fourth channel keeps a near wall from borrowing
// the brightness of a more distant column of water.
const pathLight=`
uniform sampler2D uAtlas;
uniform vec3 uEye;
uniform vec3 uForward,uRight,uUp;
uniform vec2 uScale;
uniform vec4 uSea,uFrame;
${volumeSampling}
${sunbeams}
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
    total+=textureLod(uGrid,p,0.).rgb*trans*density;
    trans*=falloff;
  }
  float gather=1.-exp(-.086*distanceToHit);
  vec3 scatter=total*length(stepRay)*(.046+.019*uSea.w)*gather;
  return 1.21*scatter/(1.21+scatter);
}
vec3 alongSightline(vec3 view,vec3 dir,float eye) {
  float distanceToHit=min(eye*length(view),uFrame.z*1.21);
  vec3 scatter=indirectLight(dir,distanceToHit);
  if(uSkylight>0.) scatter+=shaftTint(dir)*shaftsThroughWater(dir,distanceToHit).w;
  return scatter;
}
`

export const scatterFS=`
precision highp float;
uniform highp sampler2D uDepth;
uniform float uFar;
${pathLight}
in vec2 uv;
out vec4 pixel;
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
  vec3 scatter=alongSightline(view,dir,eye);
  pixel=vec4(sqrt(max(vec3(0.),scatter)),sqrt(eye/uFar));
}
`

export const integrate=`
uniform highp int uScattering;
${pathLight}
uniform sampler2D uScatter;
// Reconstruct the water column before applying the high resolution
// intersection. Align the long axis with the luminous shaft as it
// projects into the eye, even when the source is outside the frame.
vec4 beamProfile(vec2 p,vec2 uv) {
  vec4 field=texture(uScatter,p);
  if(uZone.w<=0.) return field;
  vec2 stepUV=1./vec2(textureSize(uScatter,0));
  vec2 aim=vec2(dot(uRight,uSun),dot(uUp,uSun))-uv*dot(uForward,uSun);
  vec2 direction=aim*inversesqrt(dot(aim,aim)+.00001);
  vec2 along=.926*direction*stepUV;
  vec2 across=.582*vec2(-direction.y,direction.x)*stepUV;
  vec4 column=.27*field;
  column+=.1825*(texture(uScatter,p-along+across)+texture(uScatter,p-along-across)+
                 texture(uScatter,p+along+across)+texture(uScatter,p+along-across));
  return mix(field,column,smoothstep(.0,.22,uZone.w));
}

vec3 shaftProfile(vec2 p,float fraction) {
  vec2 uv=(2.*p-1.)*uScale;
  vec4 sums=beamProfile(p,uv);
  sums*=sums;
  // Linear interpolation between the 4th, 9th, 17th and 28th samples.
  float t=28.*fraction;
  vec4 weight=clamp((t-vec4(0.,4.,9.,17.))/vec4(4.,5.,8.,11.),0.,1.);
  vec3 dir=normalize(uForward+uRight*uv.x+uUp*uv.y);
  return shaftTint(dir)*dot(sums,weight-vec4(weight.yzw,0.));
}
vec3 volumeLight(vec2 p, float z) {
  ivec2 size=textureSize(uScatter,0);
  vec2 q=p*vec2(size)-.5;
  ivec2 base=ivec2(floor(q));
  vec2 f=fract(q);
  vec3 color=vec3(0.);
  float weight=0.,support=0.;
  for(int i=0;i<4;i++) {
    ivec2 delta=ivec2(i&1,i>>1);
    vec4 samplePoint=texelFetch(uScatter,clamp(base+delta,ivec2(0),size-1),0);
    float sampleDepth=samplePoint.a*samplePoint.a*uFar;
    float diff=(sampleDepth-z)/(.159+.046*z);
    vec2 w=mix(1.-f,f,vec2(delta));
    float confidence=w.x*w.y/(1.+diff*diff);
    support+=confidence;
    if(diff>0.) confidence/=1.+diff*diff;
    weight+=confidence;
    color+=samplePoint.rgb*samplePoint.rgb*confidence;
  }
  vec3 coarse=color/max(weight,1.e-12);
  if(support>=.654) return coarse;
  // Thin silhouettes and gaps may be absent from all four adjacent
  // rays. Integrate to the true depth on this pixel only. Blend at the
  // margin so a moving edge cannot flicker between sample positions.
  vec2 pos=(p*2.-1.)*uScale;
  vec3 view=uForward+uRight*pos.x+uUp*pos.y;
  vec3 fine=alongSightline(view,normalize(view),z);
  return mix(fine,coarse,smoothstep(.259,.654,support));
}
`
