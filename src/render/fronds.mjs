import * as T from 'three'

// Apply the same lateral deflection to both faces and their cast shadow.
// The holdfast stays put. Use the instance origin to keep an individual
// in phase through camera travel, tile wrapping and changes of tier.
function modify(shader,u) {
  shader.uniforms.uFrame=u.uFrame
  shader.uniforms.uEye=u.uEye
  shader.vertexShader='uniform vec4 uFrame;\nuniform vec3 uEye;\n'+shader.vertexShader
  shader.vertexShader=shader.vertexShader.replace('void main() {',`
    void main() {
      vec2 root=(instanceMatrix[3].xz+uEye.xz)*.001533980788;
      float clock=uFrame.x;
      float h=max(0.,position.y);
      float phase=dot(root,vec2(323.,119.))+.827*clock+position.x*1.9;
      float angle=.061*sin(phase+1.98*h)+.028*sin(1.37*clock+dot(root,vec2(-98.,261.)));
      float bend=h*h*angle;
  `).replace('#include <begin_vertex>',`
    #include <begin_vertex>
    transformed.z+=bend;
  `).replace('#include <beginnormal_vertex>',`
    #include <beginnormal_vertex>
    objectNormal.xy-=objectNormal.z*vec2(.1159*h*h*cos(phase+1.98*h),
      h*(2.*angle+.12078*h*cos(phase+1.98*h)));
  `)
}

function current(shader,u) {
  shader.uniforms.uFrame=u.uFrame
  shader.uniforms.uEye=u.uEye
  shader.vertexShader='uniform vec4 uFrame;\nuniform vec3 uEye;\n'+shader.vertexShader
  shader.vertexShader=shader.vertexShader.replace('void main() {',`
    void main() {
      // The main current is common across a patch irrespective of model yaw.
      // Shorter ripples propagate up the stipe. Evaluate positions, surface
      // normals and the depth submission from the same continuous field.
      vec2 root=(instanceMatrix[3].xz+uEye.xz)*.001533980788;
      float h=max(0.,position.y);
      float clock=uFrame.x;
      float phase=dot(root,vec2(135.,-81.))+.627*clock-3.67*h;
      float swirl=dot(root,vec2(217.,151.))+.873*clock-8.23*h;
      float ripple=dot(root,vec2(571.,413.))+1.796*clock-34.71*h+12.15*position.x;
      vec3 sinP=sin(vec3(phase,swirl,ripple));
      vec3 cosP=cos(vec3(phase,swirl,ripple));
      vec2 flow=vec2(.035+.047*sinP.x+.0036*sinP.z,.024*sinP.y+.006*sinP.x);
      vec2 slope=flow+h*vec2(-.17249*cosP.x-.124956*cosP.z,-.19752*cosP.y-.02202*cosP.x);
      mat3 rotation=mat3(instanceMatrix)*(1./max(.01,length(instanceMatrix[1].xyz)));
      vec3 drift=vec3(flow.x,0.,flow.y)*rotation;
      vec3 tangentY=vec3(slope.x,0.,slope.y)*rotation;
      vec3 tangentX=vec3(h*.04374*cosP.z,0.,0.)*rotation;
  `).replace('#include <begin_vertex>',`
    #include <begin_vertex>
    transformed+=h*drift;
  `).replace('#include <beginnormal_vertex>',`
    #include <beginnormal_vertex>
    objectNormal.xy-=vec2(dot(objectNormal,tangentX),dot(objectNormal,tangentY));
  `)
}

export function flexible(material,u) {
  const stipe=material.name==='m06' || material.name==='m07'
  const deform=stipe?current:modify
  const key=stipe?'-flow':'-flex'
  const apply=material.onBeforeCompile
  const program=material.customProgramCacheKey()
  material.onBeforeCompile=(shader,r)=>{
    apply.call(material,shader,r)
    deform(shader,u)
  }
  material.customProgramCacheKey=()=>program+key
  const depth=new T.MeshDepthMaterial({depthPacking:T.RGBADepthPacking})
  depth.onBeforeCompile=shader=>deform(shader,u)
  depth.customProgramCacheKey=()=>key+'-shadow'
  return depth
}
