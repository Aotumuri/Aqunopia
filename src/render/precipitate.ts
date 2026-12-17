import { uniforms } from './water.ts'

// Project the back of a closed taper. One interpolated world ray per pixel
// works below a mouth, from above and with the eye inside a column.
export const columnVS=`
precision highp float;
uniform mat4 modelViewMatrix,projectionMatrix;
in vec3 position;
in vec4 throat,drift,flow;
out vec3 through;
flat out vec4 origin,plume,source;
void main() {
  origin=throat;
  plume=drift;
  source=flow;
  float lift=position.y*drift.z;
  float radius=throat.w*1.92+.382*lift;
  vec2 side=position.xz*radius+drift.xy*lift;
  through=throat.xyz+vec3(side.x,lift,side.y);
  gl_Position=projectionMatrix*modelViewMatrix*vec4(through,1.);
}
`

export const columnFS=`
${uniforms}
precision highp sampler3D;
uniform sampler3D uEddies;
uniform highp sampler2D uDepth;
uniform float uFar;
in vec3 through;
flat in vec4 origin,plume,source;
out vec4 pixel;

// Intersect the ray against four sloping half spaces and the two ends.
// Start at the near plane inside the plume. The nearest opaque surface
// limits integration, including objects passing through the volume.
float entrance(vec3 ray,float near) {
  vec2 d=ray.xz-ray.y*plume.xy;
  vec2 p=origin.xz-origin.y*plume.xy;
  vec4 rate=vec4(d,-d)-.382*ray.y;
  vec4 start=vec4(p,-p)+origin.w*1.92-.382*origin.y;
  vec4 hit=mix(vec4(0.),start/min(vec4(-.0000001),rate),lessThan(rate,vec4(0.)));
  float bottom=abs(ray.y)<.0000001 ? 0. : (origin.y+(ray.y>0.?0.:plume.z))/ray.y;
  return max(max(near,bottom),max(max(hit.x,hit.y),max(hit.z,hit.w)));
}

// A narrow stream first entrains cold water. The shear layer curls
// outwards and is gradually carried along by the local current.
vec2 particle(vec3 p,float size) {
  float y=p.y;
  float level=y/plume.z;
  float mixIn=smoothstep(0.,origin.w*5.6,y);
  float r=origin.w*.83+(.067+.146*mixIn)*y;
  float envelope=length(p.xz-y*plume.xy)/(1.92*origin.w+.382*y);
  // The rasterizer supplies a square cross-section. Reject the
  // empty corners before any volume fetch, including a grazing ray.
  if(envelope>=1. || y<=.29*origin.w) return vec2(0.);
  float extent=1.-smoothstep(.746,1.,envelope);
  vec2 w=p.xz-y*plume.xy*(.22+1.27*level);
  vec3 q=vec3(w.x,y*(1.+.47*level),w.y)*source.y;
  q.y-=source.z;
  q.xz+=vec2(source.x,source.x*.391);
  vec3 roll=textureLod(uEddies,q,0.).rgb*2.-1.;
  vec3 spin=textureLod(uEddies,q.yzx*2.37+.023*roll.zxy+vec3(.19*source.z,0.,0.),0.).rgb*2.-1.;
  vec2 sheet=textureLod(uEddies,q.zxy*5.73+.027*spin.yxz-vec3(0.,0.,.91*source.z),0.).rg*2.-1.;

  vec2 radial=w/r+mixIn*(.914*roll.xy+.482*spin.yz+.224*sheet);
  float wet=.711*roll.z+.418*spin.x+.245*sheet.r;
  float width=length(radial)+wet*mixIn*.448;
  float soft=smoothstep(.07,.38,size/r);
  float cloud=1.-smoothstep(.434-.18*soft,1.254+.14*soft,width);
  float flowRate=max(.05,1.+mixIn*(.834*spin.z+.723*sheet.g+.827*roll.y));
  float dilute=1.-smoothstep(.183,1.,level);
  float rho=cloud*flowRate*dilute*extent*smoothstep(.29,1.84,y/origin.w)
    *pow(origin.w/r,.43)/r;
  float froth=mixIn*clamp(.393+.31*width+.613*sheet.g-.35*spin.z+.16*wet,0.,1.);
  return vec2(rho,rho*froth);
}

void main() {
  vec3 ray=normalize(through);
  float forward=dot(ray,uForward);
  float z=texelFetch(uDepth,ivec2(gl_FragCoord.xy),0).r;
  float surface=.052*uFar/(max(.052,uFar-z*(uFar-.052))*forward);
  float a=entrance(ray,.052/forward);
  float b=min(length(through),surface);
  if(b<=a) discard;
  int n=a<7. ? 21 : 12;
  float stepSize=(b-a)/float(n);
  float jitter=fract(52.982*fract(dot(gl_FragCoord.xy,vec2(.06711,.005837))));
  float d=a+stepSize*(.131+.738*jitter);
  vec2 density=vec2(0.);
  for(int i=0;i<21;i++) {
    if(i>=n) break;
    density+=particle(ray*d-origin.xyz,stepSize);
    d+=stepSize;
  }
  float mass=density.x*stepSize*abs(plume.w);
  float alpha=(1.-exp(-mass))*source.w;
  if(alpha<.001) discard;
  vec3 at=ray*(a+b)*.5;
  float lit=illumination(at)*uFrame.y*exp(-.013*dot(at,at));
  float light=.035+.059*uSea.y*exp(-.018*uSea.x)+lit;
  float fleck=1./(1.+mass*1.23);
  float milk=density.y/max(.001,density.x);
  vec3 ash=vec3(.021,.026,.031)+vec3(.239,.267,.283)*milk*(.147+.93*fleck);
  vec3 cream=vec3(.324,.353,.367)+vec3(.268,.299,.318)*(milk*.57+fleck);
  vec3 radiance=light*(plume.w<0.?cream:ash);
  radiance+=vec3(.003,.017,.029)*(1.-exp(-.23*a));
  pixel=vec4(radiance*alpha,alpha);
}
`
