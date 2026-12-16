import { linked } from './feather.mjs'

// A size range cut in the same model frame as the exported polyps.
// Close approaches resolve fine tubes first on the near side of a limb.
// Smaller mouths recede before the larger cups along the silhouette.
const min=.00964,inverse=163,near=.524,span=1.137

export function range(size) {
  const k=Math.max(0,Math.min(1,(size-min)*inverse))
  return near+span*k*k
}

export function radials(material,unit) {
  const previous=material.onBeforeCompile
  const key=material.customProgramCacheKey()+'-radial-'+unit
  material.customProgramCacheKey=()=>key
  material.onBeforeCompile=(shader,renderer)=>{
    previous.call(material,shader,renderer)
    shader.vertexShader=linked+'uniform vec4 uFrame;\n'+shader.vertexShader
      .replace('#include <beginnormal_vertex>',`
        #include <beginnormal_vertex>
        // A slow change of spread starts above the hard lip. Inverse
        // transpose of the local bend before the polyp's rotation.
        float h=clamp((position.y*${unit.toFixed(8)}-.187)/.283,0.,1.);
        float beat=.074*sin(1.613*uFrame.x+dot(localSite.xyz,vec3(19.,-27.,34.))+localTurn.w);
        float span=1.+beat*h*h*(3.-2.*h);
        vec2 shear=position.xz*(6.*h*(1.-h)*${(1/0.283).toFixed(8)}*${unit.toFixed(8)}*beat);
        objectNormal.xz/=span;
        objectNormal.y-=dot(shear,objectNormal.xz);
        objectNormal=spin(objectNormal);
        #ifdef USE_TANGENT
          objectTangent.xz=objectTangent.xz*span+objectTangent.y*shear;
          objectTangent=spin(objectTangent);
        #endif
      `)
      .replace('#include <begin_vertex>',`
        #include <begin_vertex>
        float size=length(instanceMatrix[1].xyz);
        float reach=clamp((localSite.w-${min})*${inverse}.,0.,1.);
        float end=${near}+${span}*reach*reach;
        float dSite=length((instanceMatrix*vec4(localSite.xyz,1.)).xyz)*${unit.toFixed(8)}/size;
        float relief=1.-smoothstep(end*.704,end,dSite);
        vec3 offset=spin(position*vec3(span,1.,span))*localSite.w;
        transformed=localSite.xyz+offset*relief;
      `)
  }
}
