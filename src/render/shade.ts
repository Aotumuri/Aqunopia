// Read the same packed depth map as lit glTF surfaces. Fade coverage near
// the edge of the local map instead of outlining the light's frustum.
export const receiveShade=`
precision highp float;
#include <packing>
uniform highp int uShade;
uniform float uShadeWeight;
uniform highp sampler2D uOccluders;
uniform mat4 uProjection;
uniform vec3 uSource;
uniform vec2 uTexel;

float filteredShade(vec2 uv,float z) {
  vec2 q=uv/uTexel-.5;
  vec2 a=(floor(q)+.5)*uTexel;
  vec2 b=a+uTexel;
  vec4 d=vec4(unpackRGBAToDepth(texture(uOccluders,a)),
    unpackRGBAToDepth(texture(uOccluders,vec2(b.x,a.y))),
    unpackRGBAToDepth(texture(uOccluders,vec2(a.x,b.y))),
    unpackRGBAToDepth(texture(uOccluders,b)));
  vec4 v=step(d,vec4(z));
  vec2 f=fract(q);
  return mix(mix(v.x,v.y,f.x),mix(v.z,v.w,f.x),f.y);
}

float shadeAt(vec3 p, vec3 n) {
  if(uShade==0) return 0.;
  bool sun=uShade==1;
  vec3 L=sun ? uSource : normalize(uSource-p);
  float slope=1.-abs(dot(n,L));
  float bias=sun ? .019+.039*slope : .007+.024*slope;
  vec4 s=uProjection*vec4(p+n*bias,1.);
  if(s.w<.001) return 0.;
  vec3 q=s.xyz/s.w;
  vec3 edge=min(q,1.-q);
  float weight=smoothstep(.0,.104,min(min(edge.x,edge.y),edge.z*3.));
  if(weight<.001) return 0.;
  float z=q.z-(sun?.00018:.00025);
  return filteredShade(q.xy,z)*weight*uShadeWeight;
}
`

export const occluderFS=`
precision highp float;
#include <packing>
out vec4 packedColor;
void main(){ packedColor=packDepthToRGBA(gl_FragCoord.z); }
`
