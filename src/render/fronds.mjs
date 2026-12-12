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

export function flexible(material,u) {
  const apply=material.onBeforeCompile
  const program=material.customProgramCacheKey()
  material.onBeforeCompile=(shader,r)=>{
    apply.call(material,shader,r)
    modify(shader,u)
  }
  material.customProgramCacheKey=()=>program+'-flex'
  const depth=new T.MeshDepthMaterial({depthPacking:T.RGBADepthPacking})
  depth.onBeforeCompile=shader=>modify(shader,u)
  depth.customProgramCacheKey=()=>'flex-shadow'
  return depth
}
