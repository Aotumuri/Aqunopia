import { integrate } from './inscatter.ts'

// Reconstruct view depth using the same projection as the surface pass.
// Opposite sample pairs cancel a smooth slope. Reject large discontinuities
// so a nearby fin doesn't darken an unrelated surface across the water.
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
float eye(vec2 p){
  float z = texture(uDepth,p).r;
  return .052*uFar / max(.052,uFar-z*(uFar-.052));
}
float contact(vec2 p, vec2 r, float z, float range){
  vec2 d = (z-vec2(eye(p+r),eye(p-r)))/range;
  float fade = 1.-smoothstep(.65,1.42,max(abs(d.x),abs(d.y)));
  return fade*smoothstep(.012,.55,d.x+d.y);
}
float brightness(vec3 c){return dot(c,vec3(.25,.6,.15));}

void main() {
  vec2 p = uv*.5+.5;
  vec4 surface = texture(uColor,p);
  vec3 c = surface.rgb;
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
  float spike = smoothstep(.13,.42,abs(brightness(mid-c)));
  c = mix(filtered,mid,.15*edge*uFilter+.29*spike);
  float z=eye(p);
  // Keep a thin foreground fold from shading the unrelated water
  // behind it. Reject gaps outside a short depth interval. Only the
  // transmitted light belongs to the obscured surface.
  float diameter=.026/(z*uPixel.y);
  if(z<44. && diameter>.51) {
    float px=clamp(diameter,1.51,10.);
    vec2 s = uPixel * px;
    float range=.202+.0036*z;
    float shade = contact(p,s*vec2(1.,.19),z,range)+contact(p,s*vec2(-.19,1.),z,range)
      + contact(p,s*vec2(.32,.47),z,range*.63)+contact(p,s*vec2(.47,-.32),z,range*.63);
    float fog=exp(-z*mix(.019,.119,uZone.w));
    float visible=smoothstep(.51,1.71,diameter);
    c *= 1.-vec3(.12,.101,.076)*shade*fog*visible*(1.-smoothstep(11.,44.,z));
  }
  if(uScattering==2) c+=(1.-c)*shaftProfile(p,surface.a);
  else if(uScattering>0) c+=(1.-c)*volumeLight(p,z);
  pixel=vec4(c,1.);
}`
