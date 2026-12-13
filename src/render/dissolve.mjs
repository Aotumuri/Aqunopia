// A positive cut keeps the leading fraction of a pixel sequence. The
// other tier gets the negative of the same cut and fills the complement.
// Both remain opaque. No time-varying grain, sorting or blended depth.
export function dissolve(material) {
  const previous=material.onBeforeCompile
  const name=material.customProgramCacheKey()+'-paired'
  material.customProgramCacheKey=()=>name
  material.onBeforeCompile=(shader,renderer)=>{
    previous.call(material,shader,renderer)
    shader.vertexShader='attribute float tierCut;\nflat varying float vTierCut;\n'+
      shader.vertexShader.replace('void main() {','void main() {\n vTierCut=tierCut;')
    shader.fragmentShader='flat varying float vTierCut;\n'+
      shader.fragmentShader.replace('void main() {',`void main() {
        if(vTierCut!=0.) {
          float grain=fract(52.982*fract(dot(gl_FragCoord.xy,vec2(.06711,.005837))));
          if((grain<abs(vTierCut)) != (vTierCut>0.)) discard;
        }`)
  }
}
