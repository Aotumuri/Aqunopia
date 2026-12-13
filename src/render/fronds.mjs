import * as T from 'three'
import { curl, curledNormal } from './curl.mjs'
import { flexAxis } from './feather.mjs'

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

export function current(shader,u,solitary,blade=false) {
  if(blade) shader.vertexShader='attribute vec4 _hinge;\n'+shader.vertexShader
  shader.uniforms.uFrame=u.uFrame
  shader.uniforms.uEye=u.uEye
  shader.vertexShader='uniform vec4 uFrame;\nuniform vec3 uEye;\n'+shader.vertexShader
  shader.vertexShader=shader.vertexShader.replace('void main() {',`
    void main() {
      // The main current is common across a patch irrespective of model yaw.
      // Shorter ripples propagate up the stipe. Evaluate positions, surface
      // normals and the depth submission from the same continuous field.
      vec2 root=(instanceMatrix[3].xz+uEye.xz)*.001533980788;
      float clock=uFrame.x;
      float size=max(.01,length(instanceMatrix[1].xyz));
      mat3 rotation=mat3(instanceMatrix)*(1./size);
      float response=rotation[0].x-.527*rotation[0].z;
      ${blade?curl(solitary):'vec3 tissue=position;'}
      float h=max(0.,tissue.y);
      float phase=dot(root,vec2(135.,-81.))+.627*clock-3.67*h;
      float swirl=dot(root,vec2(217.,151.))+.873*clock-8.23*h+.747*response;
      // A shorter travelling wave curls adjacent vanes at different phases.
      // Use the material position so it stays continuous across joints.
      float ripple=dot(root,vec2(571.,413.))+1.796*clock-34.71*h+
        35.15*tissue.x-23.71*tissue.z+2.81*response;
      vec3 sinP=sin(vec3(phase,swirl,ripple));
      vec3 cosP=cos(vec3(phase,swirl,ripple));
      vec2 flow=vec2(.035+.047*sinP.x+.0036*sinP.z,.024*sinP.y+.006*sinP.x);
      vec2 slope=flow+h*vec2(-.17249*cosP.x-.124956*cosP.z,-.19752*cosP.y-.02202*cosP.x);
      vec3 drift=vec3(flow.x,0.,flow.y)*rotation;
      vec3 tangentY=vec3(slope.x,0.,slope.y)*rotation;
      vec3 shear=vec3(h*.0036*cosP.z,0.,0.)*rotation;
      vec3 tangentX=vec3(1.,0.,0.)+35.15*shear;
      vec3 tangentZ=vec3(0.,0.,1.)-23.71*shear;
      tangentY.y+=1.;
      // Water displaced by the visitor pushes nearby tissue back
      // toward its stipe. Use one direction per instance to keep both
      // edges of a blade together when the camera crosses its midline.
      vec3 point=tissue+h*drift;
      vec3 delta=(instanceMatrix[3].xyz*rotation)+point*size;
      vec3 bend=vec3(0.);
      vec3 gradient=vec3(0.);
      float rr=dot(delta,delta);
      const float reach2=${solitary?'6.25':'2.25'};
      if(rr<reach2) {
        float height=clamp(-instanceMatrix[3].y/size,0.,1.);
        ${solitary?`
        // Project the single supporting stipe, including its terminal
        // float. Do not treat the long horizontal vanes as a trunk.
        height=min(height,.966);
        vec2 spine=height*vec2(.068*height+.026*sin(7.2*height)+.004*sin(17.31*height),
          .019*cos(9.8*height)+.007*sin(12.3*height));`:`
        vec2 spine=vec2(.058*height+.187*smoothstep(.83,1.,height),.008*height);`}
        float atEye=dot(root,vec2(135.,-81.))+.627*clock-3.67*height;
        vec2 water=vec2(.035+.047*sin(atEye),.024*sin(dot(root,vec2(217.,151.))+.873*clock-8.23*height+.747*response)+.006*sin(atEye));
        vec2 side=(instanceMatrix[3].xyz*rotation).xz+size*(spine+height*(vec3(water.x,0.,water.y)*rotation).xz);
        vec2 push=side*inversesqrt(.029+dot(side,side));
        // Pin the basal centimetres even when the observer is above them.
        // Use the same local attenuation in the inverse transpose.
        float level=clamp((h*size-.034)/1.47,0.,1.);
        float flexible=level*level*(3.-2.*level);
        bend=vec3(push.x,0.,push.y)*${solitary?'.981':'.512'};
        float weight=1.-rr/reach2;
        gradient=-4./reach2*weight*flexible*delta;
        gradient.y+=weight*weight*(6./1.47)*level*(1.-level);
        ${solitary?`
        // Long trailing straps yield further than the buoyant support.
        // The derivative is in the water frame, after the travelling wave.
        vec2 separation=delta.xz-side;
        float span=max(.001,length(separation));
        float arc=clamp((span-.21)/2.46,0.,1.);
        float give=.162+.838*arc*arc*(3.-2.*arc);
        gradient*=give;
        gradient.xz+=weight*weight*flexible*(.838*6./2.46)*arc*(1.-arc)*separation/span;
        flexible*=give;`:''}
        point+=bend*(weight*weight*flexible/size);
      }
  `).replace('#include <begin_vertex>',`
    #include <begin_vertex>
    transformed=point;
  `).replace('#include <beginnormal_vertex>',`
    #include <beginnormal_vertex>
    ${blade?curledNormal:''}
    mat3 cofactor=mat3(cross(tangentY,tangentZ),cross(tangentZ,tangentX),cross(tangentX,tangentY));
    objectNormal=cofactor*objectNormal;
    objectNormal-=gradient*dot(objectNormal,bend)/(1.+dot(gradient,bend));
    #ifdef USE_TANGENT
      objectTangent=mat3(tangentX,tangentY,tangentZ)*objectTangent;
      objectTangent+=bend*dot(gradient,objectTangent);
    #endif
  `)
}

export function flexible(material,u) {
  const solitary=material.name==='m61' || material.name==='m62'
  const stipe=solitary || material.name==='m06' || material.name==='m07'
  const blade=material.name==='m06'||material.name==='m61'
  const tips=material.name==='m60'
  const colony=material.name==='m59' || tips
  const deform=colony?(shader,u)=>flexAxis(shader,u,tips):stipe?(shader,u)=>current(shader,u,solitary,blade):modify
  const key=(colony?tips?'-feeding':'-axis':solitary?'-crown':stipe?'-flow':'-flex')+(blade?'-blade':'')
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
