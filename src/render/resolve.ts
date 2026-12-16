import { eyeDepth, localShade } from './contact.ts'
import { integrate } from './inscatter.ts'

// Reconstruct view depth using the same projection as the surface pass.
export const resolveFS = `#version 300 es
precision highp float;
uniform highp sampler2D uDepth;
uniform sampler2D uColor;
uniform vec2 uPixel;
uniform float uFar;
uniform float uFilter;
${integrate}
in vec2 uv;
out vec4 pixel;
${eyeDepth}
${localShade}
float brightness(vec3 c){return dot(c,vec3(.25,.6,.15));}

void main() {
  vec2 p = uv*.5+.5;
  vec4 surface = texture(uColor,p);
  vec3 c = surface.rgb;
  if(uFilter==0.) {
    // A single colour sample and the depth-aware water column.
    pixel=vec4(c+(1.-c)*volumeLight(p,eye(p)),1.);
    return;
  }
  vec3 l = texture(uColor,p-vec2(uPixel.x,0.)).rgb;
  vec3 r = texture(uColor,p+vec2(uPixel.x,0.)).rgb;
  vec3 a = texture(uColor,p-vec2(0.,uPixel.y)).rgb;
  vec3 b = texture(uColor,p+vec2(0.,uPixel.y)).rgb;
  vec2 g = vec2(brightness(r-l),brightness(b-a));
  float edge = smoothstep(.047,.34,length(g));
  vec3 mid = (l+r+a+b)*.25;
  vec2 axis = vec2(-g.y,g.x) / (.0001+length(g)) * uPixel;
  vec3 along = (texture(uColor,p+.88*axis).rgb+texture(uColor,p-.88*axis).rgb)*.5;
  vec3 filtered = mix(c,along,.39*edge*uFilter);
  float z=eye(p);
  float spike=abs(brightness(mid-c));
  float fine=1.-smoothstep(1.25,3.7,z);
  // Concentrated one-pixel glints change coverage at a small fraction
  // of a pixel. Limit isolated extrema without blurring a linear ramp.
  float fleck=smoothstep(.031,.147,spike)*fine;
  c=mix(filtered,mid,.15*edge*uFilter+.23*smoothstep(.13,.42,spike)+.325*fleck);
  // Apply only to transmitted light, ahead of the water integral.
  float diameter=.026/(z*uPixel.y);
  if(z<44. && diameter>.51) {
    float reach=(1.-smoothstep(8.,15.,z))*smoothstep(.51,.91,diameter);
    float narrow=reach<1.?localShade(p,z):0.;
    float broad=reach>0.?gatherShade(p,z):0.;
    float fog=exp(-z*mix(.019,.119,uZone.w))*(1.-smoothstep(11.,44.,z));
    vec3 detailShade=vec3(.12,.101,.076)*narrow*smoothstep(.51,1.71,diameter);
    vec3 tint=vec3(.879,.776,.653)*mix(.562,1.,smoothstep(.37,1.14,z));
    c*=1.-mix(detailShade,tint*broad,reach)*fog;
  }
  if(uScattering==2) c+=(1.-c)*shaftProfile(p,surface.a);
  else if(uScattering>0) c+=(1.-c)*volumeLight(p,z);
  pixel=vec4(c,1.);
}`
