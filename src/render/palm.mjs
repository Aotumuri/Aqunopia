// Keep the woody base and flattened shoulder together. Send a wave
// along the free sheet with three overlapping rotations. Each hinge
// is a point on that blade's own rest surface in packed coordinates.
const joints=`
attribute vec4 _hinge;
attribute vec4 _flex1;
attribute vec4 _flex2;
`
const turn=`
mat3 turnThrough(vec3 axis,float angle) {
  mat3 r=mat3(0.,axis.z,-axis.y,-axis.z,0.,axis.x,axis.y,-axis.x,0.);
  return mat3(1.)+sin(angle)*r+(1.-cos(angle))*r*r;
}
`
const swing=`
      bool crown=_hinge.y<.39;
      float v=crown?1.-1.25*uv.y:1.-uv.y;
      vec3 pin=crown?vec3(.036,.58,.104):_hinge.xyz;
      float azimuth=3.14159265*_hinge.w;
      vec3 pole=normalize(vec3(-sin(azimuth),.12,cos(azimuth)));
      float pulse=dot(root,vec2(147.,-213.))+_hinge.y*25.33+azimuth*1.075+
        1.192*response+dot(_hinge.xz,vec2(48.21,-21.12));
      vec3 samples=vec3(.032,_flex1.w,_flex2.w);
      vec3 phase=1.836*clock+pulse-2.43*samples;
      vec3 wave=vec3(.113,.164,.183)*sin(phase)+.032*sin(3.199*clock-.834*pulse-5.891*samples);
      vec3 gain=smoothstep(vec3(0.,.22,.56),vec3(.103,.464,.804),vec3(v));
      vec3 angle=wave*gain;
      mat3 distal=turnThrough(pole,angle.z);
      mat3 median=turnThrough(pole,angle.y);
      mat3 basal=turnThrough(pole,angle.x);
      vec3 tissue=_flex2.xyz+distal*(position-_flex2.xyz);
      tissue=_flex1.xyz+median*(tissue-_flex1.xyz);
      tissue=pin+basal*(tissue-pin);
      mat3 pose=basal*median*distal;

      // Turn the individual blade under a local wash. A passing eye
      // near the stem should not drag the surrounding bed with it.
      vec3 nearEye=transpose(lean)*(instanceMatrix[3].xyz*rotation)+size*pin;
      vec3 ray=normalize(vec3(cos(azimuth),crown?.638:-.169,sin(azimuth)));
      float span=clamp(-dot(nearEye,ray),0.,size*(crown?.755:.492));
      vec3 closest=nearEye+ray*span;
      float distance2=dot(closest,closest);
      if(distance2<.61) {
        vec3 spin=cross(ray,closest);
        float q=dot(spin,spin);
        float width=1.-distance2/.61;
        float tilt=.756*width*width*sqrt(q/(.151*.151+q));
        mat3 slip=turnThrough(spin*inversesqrt(.00000001+q),tilt*gain.x);
        tissue=pin+slip*(tissue-pin);
        pose=slip*pose;
      }
`

export function palmCurrent(shader,u,blade) {
  shader.uniforms.uFrame=u.uFrame
  shader.uniforms.uEye=u.uEye
  shader.vertexShader=(blade?joints:'')+turn+'uniform vec4 uFrame;\nuniform vec3 uEye;\n'+shader.vertexShader
  shader.vertexShader=shader.vertexShader.replace('void main() {',`
    void main() {
      vec2 root=(instanceMatrix[3].xz+uEye.xz)*.001533980788;
      float clock=uFrame.x;
      float size=max(.001,length(instanceMatrix[1].xyz));
      mat3 rotation=mat3(instanceMatrix)/size;
      float response=rotation[0].x-.527*rotation[0].z;
      float pitch=.029+.072*sin(.627*clock+dot(root,vec2(135.,-81.)))+
        .027*sin(.873*clock+dot(root,vec2(217.,151.))+.75*response);
      mat3 lean=turnThrough(normalize(vec3(.172,0.,-.985)*rotation),pitch);
      vec3 upper=instanceMatrix[3].xyz*rotation+size*(lean*vec3(.029,.459,.075));
      float d2=dot(upper,upper);
      if(d2<1.116) {
        float q=dot(upper.xz,upper.xz);
        float weight=1.-d2/1.116;
        float pressure=.283*weight*weight*sqrt(q/(.23*.23+q));
        vec3 about=vec3(upper.z,0.,-upper.x)*inversesqrt(.0000001+q);
        lean=turnThrough(about,pressure)*lean;
      }
      ${blade?swing:'vec3 tissue=position;mat3 pose=mat3(1.);'}
  `).replace('#include <begin_vertex>',`
    #include <begin_vertex>
    transformed=lean*tissue;
  `).replace('#include <beginnormal_vertex>',`
    #include <beginnormal_vertex>
    objectNormal=lean*pose*objectNormal;
    #ifdef USE_TANGENT
      objectTangent=lean*pose*objectTangent;
    #endif
  `)
}
