// At depth even the tissue between two bright mouths should stay dark.
// The per-vertex mask measures luminous tissue. A brief travelling pulse
// along the axis, then recovery, can bring a few nearby rows up together.
export function photocytes(shader) {
  shader.fragmentShader='varying vec3 vFeather;\n'+shader.fragmentShader.replace(
    '#include <opaque_fragment>',`
    float edge=1.-max(.0,dot(normal,normalize(vViewPosition)));
    float reach=length(vViewPosition);
    float scatter=smoothstep(.78,.991,-dot(normalize(vViewPosition)*mat3(viewMatrix),uForward));
    vec3 rose=vec3(1.,.497,.364);
    outgoingLight+=rose*diffuseColor.rgb*scatter*uFrame.y*(.051+.176*edge*edge)/(1.+.133*reach*reach);
    #ifdef USE_COLOR_ALPHA
      vec3 blue=mix(vec3(.087,.639,1.),vec3(.158,1.,.689),vFeather.z);
      float mask=max(0.,vColor.a-.042);
      outgoingLight*=mix(vec3(.781,.637,.711),vec3(.819,1.,1.063),vFeather.y);
      outgoingLight+=blue*mask*(.289+1.395*vFeather.x)*(.273+.798*vFeather.y);
      outgoingLight+=vec3(.004,.021,.033)*edge*edge*(.419+vFeather.x);
    #endif
    #include <opaque_fragment>
  `)
}

const linked=`
attribute vec4 localSite;
attribute vec4 localTurn;
vec3 spin(vec3 p){
  vec3 v=2.*cross(localTurn.xyz,p);
  return p+localTurn.w*v+cross(localTurn.xyz,v);
}
`

export function flexAxis(shader,u,small=false) {
  shader.uniforms.uFrame=u.uFrame
  shader.uniforms.uEye=u.uEye
  shader.vertexShader=(small?linked:'')+'uniform vec4 uFrame;\nuniform vec3 uEye;\nvarying vec3 vFeather;\n'+
    shader.vertexShader.replace('void main() {',`
    void main() {
      vec2 root=(instanceMatrix[3].xz+uEye.xz)*.001533980788;
      vec3 cycles=vec3(dot(root,vec2(311.,-229.)),dot(root,vec2(1897.,717.)),dot(root,vec2(-43.,81.)));
      ${small?`
      // Small crown movements precede a retraction in the visitor's wake.
      // The contraction begins above the cup so the attachment never slips.
      float clock=dot(localSite.xyz,vec3(117.,-73.,87.))+.897*uFrame.x+cycles.z;
      vec3 atEye=(instanceMatrix*vec4(localSite.xyz,1.)).xyz;
      float close=1.-smoothstep(.011,.363,dot(atEye,atEye));
      float shrink=.153*sin(clock)-.39*close;
      float progress=clamp((position.y-.51)/.313,0.,1.);
      float release=progress*progress*(3.-2.*progress);
      float derivative=6.*progress*(1.-progress)/.313;
      float span=1.+release*shrink;
      float rise=.032*sin(clock+2.17)-.057*close;
      float axial=1.+derivative*rise;
      vec2 shear=position.xz*(derivative*shrink);
      vec3 local=position;
      local.xz*=span;
      local.y+=release*rise;
      vec3 site=localSite.xyz+spin(local)*localSite.w;
      `:'vec3 site=position;'}
      float h=max(0.,site.y);
      float x=site.x;
      float time=uFrame.x;
      float drift=cycles.x+.612*time-2.491*h;
      float ripple=cycles.z+.833*time-6.219*h+1.7*x;
      float sway=.029+.065*sin(drift)+.018*sin(ripple);
      // A second mode twists the feeding edges with a delay up the shaft.
      float lean=.426*sin(cycles.y)+.251*sin(cycles.z);
      float turn=.259*sin(cycles.x-.317*time+3.75*h)+lean;
      float offset=h*h*sway+h*x*turn;
      float slope=2.*h*sway-h*h*(.161915*cos(drift)+.111942*cos(ripple))
        +x*(turn+h*.97125*cos(cycles.x-.317*time+3.75*h));
      float fold=.0306*h*h*cos(ripple)+h*turn;
      float index=.5+.5*cos(cycles.y);
      float width=.87+.253*index;
      float leanX=.131*sin(cycles.x)+.044*sin(cycles.z+.68*time);
      // The water displaced by the observer carries the exposed rows
      // to one side. Use a single direction down the shaft. The smooth
      // gradient and bounded reach keep the field from folding over.
      vec3 point=vec3(site.x*width+h*h*leanX,site.y,site.z+offset);
      vec3 force=vec3(0.);
      vec3 gradient=vec3(0.);
      float size=max(.01,length(instanceMatrix[1].xyz));
      vec3 foot=instanceMatrix[3].xyz*(mat3(instanceMatrix)/size);
      vec3 delta=foot+point*size;
      float rr=dot(delta,delta);
      if(rr<.36) {
        float level=clamp(-foot.y/size,0.,.94);
        vec2 side=foot.xz+vec2(.039,.021)*size*level;
        side*=inversesqrt(.0027+dot(side,side));
        float weight=1.-rr/.36;
        force=vec3(side.x,0.,side.y)*min(.183,.168*size)*smoothstep(.03,.37,level);
        gradient=-4./.36*weight*delta;
        point+=force*(weight*weight/size);
      }
      float advance=fract(time*(.082+.031*index)+cycles.y*.159154943)*4.1;
      float pulse=advance-.214-.914*h-abs(x)*.76;
      float wave=exp(-pulse*pulse*(pulse<0.?146.:26.));
      vFeather=vec3(wave,.5+.5*sin(167.*h-63.*x+cycles.y),index);
    `).replace('#include <begin_vertex>',`
      #include <begin_vertex>
      transformed=point;
    `).replace('#include <beginnormal_vertex>',`
      #include <beginnormal_vertex>
      ${small?`
      objectNormal.xz/=span;
      objectNormal.y=(objectNormal.y-dot(objectNormal.xz,shear))/axial;
      objectNormal=spin(objectNormal);
      `:''}
      objectNormal.x=(objectNormal.x-objectNormal.z*fold)/width;
      objectNormal.y-=objectNormal.z*slope+2.*leanX*h*objectNormal.x;
      objectNormal-=gradient*dot(objectNormal,force)/(1.+dot(gradient,force));
      #ifdef USE_TANGENT
        ${small?`
        objectTangent.xz=objectTangent.xz*span+objectTangent.y*shear;
        objectTangent.y*=axial;
        objectTangent=spin(objectTangent);
        `:''}
        objectTangent.z+=dot(objectTangent.xy,vec2(fold,slope));
        objectTangent.x=objectTangent.x*width+objectTangent.y*2.*leanX*h;
        objectTangent+=force*dot(gradient,objectTangent);
      #endif
    `)
}
