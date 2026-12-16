// A positive cut keeps the leading fraction of a pixel sequence. The
// other tier gets the negative of the same cut and fills the complement.
// Both remain opaque. No time-varying grain, sorting or blended depth.
function mask(cut,coords) {
  return `
        if(${cut}!=0.) {
          float grain=fract(52.982*fract(dot(gl_FragCoord.${coords},vec2(.06711,.005837))));
          if((grain<abs(${cut})) != (${cut}>0.)) discard;
        }`
}

export function dissolve(material,layered=false) {
  const previous=material.onBeforeCompile
  const name=material.customProgramCacheKey()+(layered?'-layered':'-paired')
  const type=layered?'vec2':'float'
  // In a layered batch x follows residency. Cast depth from the same
  // scalar. The independent lens transition in y affects only colour.
  const test=layered?mask('vTierCut.x','yx')+mask('vTierCut.y','xy'):mask('vTierCut','xy')
  material.customProgramCacheKey=()=>name
  material.onBeforeCompile=(shader,renderer)=>{
    previous.call(material,shader,renderer)
    const varying='flat varying '+type+' vTierCut;\n'
    shader.vertexShader='attribute '+type+' tierCut;\n'+varying+
      shader.vertexShader.replace('void main() {','void main() {\n vTierCut=tierCut;')
    shader.fragmentShader=varying+shader.fragmentShader.replace('void main() {','void main() {'+test)
  }
}
