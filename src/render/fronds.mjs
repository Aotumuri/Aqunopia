import { solitaryWake, branchingWake, bladeTurn } from '../geometry/wake.ts'
import * as T from 'three'
import { bendAttributes, curl, curledNormal, swivel, swivelNormal } from './curl.mjs'
import { palmCurrent } from './palm.mjs'
import { fanCurrent } from './gorgonian.ts'
import { flexAxis, linked } from './feather.mjs'

// Apply the same lateral deflection to both faces and their cast shadow.
// The holdfast stays put. Use the instance origin to keep an individual
// in phase through camera travel, tile wrapping and changes of tier.
function modify(shader,u,crown) {
  shader.uniforms.uFrame=u.uFrame
  shader.uniforms.uEye=u.uEye
  const head='uniform vec4 uFrame;\nuniform vec3 uEye;\n'+fanCurrent+'\n'
  shader.vertexShader=head+(crown?linked+'varying vec4 vCalyx;\n':'')+shader.vertexShader
  shader.vertexShader=shader.vertexShader.replace('void main() {',`
    void main() {
      ${crown?`
      // Open and fold above the lip. No radial displacement at the
      // attachment even while the supporting branch is in motion.
      float cycle=1.48*uFrame.x+dot(localSite.xyz,vec3(87.,-61.,14.))
        +dot((instanceMatrix[3].xz+uEye.xz)*.001533980788,vec2(311.,-73.));
      float pulse=.078*sin(cycle);
      float h=clamp((position.y-.275)/.392,0.,1.);
      float spread=1.+pulse*h*h*(3.-2.*h);
      vec2 gradient=position.xz*(6./.392*pulse*h*(1.-h));
      vec3 axis=localSite.xyz+spin(position*vec3(spread,1.,spread))*localSite.w;
      `:'vec3 axis=position;'}
      vec3 warp=fanWarp(axis,instanceMatrix[3].xz+uEye.xz,uFrame.x);
      ${crown?`
      vec3 aperture=spin(vec3(0.,1.,0.));
      aperture.z+=dot(aperture.xy,warp.yz);
      float pigment=.916+.139*sin(dot(localSite.xyz,vec3(116.,133.,-63.)));
      vCalyx=vec4(normalize(mat3(instanceMatrix)*aperture),pigment);
      `:''}
  `).replace('#include <begin_vertex>',`
    #include <begin_vertex>
    transformed=axis;
    transformed.z+=warp.x;
  `).replace('#include <beginnormal_vertex>',`
    #include <beginnormal_vertex>
    ${crown?`
    objectNormal.xz/=spread;
    objectNormal.y-=dot(gradient,objectNormal.xz);
    objectNormal=spin(objectNormal);
    #ifdef USE_TANGENT
      objectTangent.xz=objectTangent.xz*spread+objectTangent.y*gradient;
      objectTangent=spin(objectTangent);
    #endif`:''}
    objectNormal.xy-=objectNormal.z*warp.yz;
    #ifdef USE_TANGENT
      objectTangent.z+=dot(objectTangent.xy,warp.yz);
    #endif
  `)
}

export function current(shader,u,solitary,blade=false) {
  const wake=solitary?solitaryWake:branchingWake
  const {support,span}=solitaryWake
  if(blade) shader.vertexShader=bendAttributes+shader.vertexShader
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
      ${blade?curl(solitary):''}
      // Every sheet inherits the current of its own attachment.
      vec3 kelpSample=${blade?'_hinge.xyz':'position'};
      float h=max(0.,kelpSample.y);
      float phase=dot(root,vec2(135.,-81.))+.627*clock-3.67*h;
      float swirl=dot(root,vec2(217.,151.))+.873*clock-8.23*h+.747*response;
      // A shorter travelling wave curls adjacent vanes at different phases.
      // Use the material position so it stays continuous across joints.
      float ripple=dot(root,vec2(571.,413.))+1.796*clock-34.71*h+
        35.15*kelpSample.x-23.71*kelpSample.z+2.81*response;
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
      // A shoot bends away from the visitor. Farther out, the long
      // free blade can turn with the current more easily than it can
      // shorten. Give both edges the same sideways impulse.
      vec3 point=kelpSample+h*drift;
      vec3 delta=(instanceMatrix[3].xyz*rotation)+point*size;
      vec3 bend=vec3(0.);
      vec3 gradient=vec3(0.);
      float stretch=1.;
      float rr=dot(delta,delta);
      const float reach2=${wake.radius2};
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
        float spanwise=smoothstep(.28,${wake.onset},length(side));
        float angle=-${wake.turn}*spanwise;
        push=mat2(cos(angle),sin(angle),-sin(angle),cos(angle))*push;
        // Use one common allowance so the holdfast and blade roots
        // cannot lift their crown through the waterline.
        float localDepth=-uEye.y-sqrt(reach2)-size*${bladeTurn.lever};
        float slack=max(localDepth,max(0.,-uEye.y-instanceMatrix[3].y-size));
        float lift=min(${wake.lift},slack/${wake.release})*spanwise;
        ${solitary?'':`// Above an overhanging crown, ease the upward motion of a
        // lower blade. Use one distance per shoot so neighbouring
        // sockets share a field even on opposite sides of a bend.
        float runner=smoothstep(${wake.across[0]},${wake.across[1]},length(instanceMatrix[3].xz)/size);
        float ramp=clamp((delta.y+${wake.below})/${wake.depth},0.,1.);
        float opening=runner*${wake.release}*lift*6./${wake.depth}*ramp*(1.-ramp);
        lift*=mix(1.,ramp*ramp*(3.-2.*ramp),runner);`}
        // Pin the basal centimetres even when the observer is above them.
        // Use the same local attenuation in the inverse transpose.
        float level=clamp((h*size-.034)/1.47,0.,1.);
        float flexible=level*level*(3.-2.*level);
        bend=vec3(push.x,lift,push.y)*${wake.release};
        float weight=1.-rr/reach2;
        gradient=-4./reach2*weight*flexible*delta;
        gradient.y+=weight*weight*(6./1.47)*level*(1.-level);
        ${solitary?`
        // Long trailing straps yield further than the buoyant support.
        // The derivative is in the water frame, after the travelling wave.
        vec2 separation=delta.xz-side;
        float span=max(.001,length(separation));
        float arc=clamp((span-.21)/${span},0.,1.);
        float give=${support}+${1-support}*arc*arc*(3.-2.*arc);
        gradient*=give;
        gradient.xz+=weight*weight*flexible*(${1-support}*6./${span})*arc*(1.-arc)*separation/span;
        flexible*=give;`:`stretch+=opening*weight*weight*flexible;`}
        point+=bend*(weight*weight*flexible/size);
      }
      ${blade?swivel(solitary):''}
  `).replace('#include <begin_vertex>',`
    #include <begin_vertex>
    transformed=point${blade?'+slip*travel':''};
  `).replace('#include <beginnormal_vertex>',`
    #include <beginnormal_vertex>
    ${blade?curledNormal+swivelNormal:`
    mat3 cofactor=mat3(cross(tangentY,tangentZ),cross(tangentZ,tangentX),cross(tangentX,tangentY));
    objectNormal=cofactor*objectNormal;
    // Differentiate the height-sensitive lift as well as the radial
    // falloff. The differential is diagonal plus an outer product.
    // Apply the inverse transpose to normals and the forward map
    // to the tangent, in the frame of the underlying current.
    objectNormal.y/=stretch;
    vec3 inverseSlope=gradient;
    inverseSlope.y/=stretch;
    objectNormal-=inverseSlope*dot(objectNormal,bend)/(1.+dot(inverseSlope,bend));
    #ifdef USE_TANGENT
      objectTangent=mat3(tangentX,tangentY,tangentZ)*objectTangent;
      objectTangent=vec3(1.,stretch,1.)*objectTangent+bend*dot(gradient,objectTangent);
    #endif`}
  `)
}

export function flexible(material,u) {
  const solitary=material.name==='m61' || material.name==='m62'
  const stipe=solitary || material.name==='m06' || material.name==='m07'
  const blade=material.name==='m06'||material.name==='m61'
  const crown=material.name==='m71'
  const tips=material.name==='m60'
  const colony=material.name==='m59' || tips
  const palm=material.name==='m65' || material.name==='m66'
  function deform(shader,u) {
    if(palm) return palmCurrent(shader,u,material.name==='m65')
    if(colony) return flexAxis(shader,u,tips)
    if(stipe) return current(shader,u,solitary,blade)
    modify(shader,u,crown)
  }
  const family=colony?tips?'-feeding':'-axis':solitary?'-crown':stipe?'-flow':'-flex'
  const key=palm || crown?'-'+material.name:family+(blade?'-blade':'')
  const apply=material.onBeforeCompile
  const program=material.customProgramCacheKey()
  material.onBeforeCompile=(shader,r)=>{
    apply.call(material,shader,r)
    deform(shader,u)
    // The fixed holdfast shares names and maps, but lacks the
    // terminal tissues of the articulated giant kelp.
    if(stipe && !solitary) shader.fragmentShader='#define KELP_SHOOT\n'+shader.fragmentShader
  }
  material.customProgramCacheKey=()=>program+key
  const depth=new T.MeshDepthMaterial({depthPacking:T.RGBADepthPacking})
  depth.userData.stipe=stipe
  depth.onBeforeCompile=shader=>deform(shader,u)
  depth.customProgramCacheKey=()=>key+'-shadow'
  return depth
}
