// A mineral fibre web scatters a little of the incident light through
// the back. Retain depth writes and let actual gaps admit direct light.
export function woven(shader) {
  shader.fragmentShader=shader.fragmentShader.replace('#include <lights_physical_pars_fragment>',`
#include <lights_physical_pars_fragment>
void RE_Woven(const in IncidentLight source, const in vec3 pos, const in vec3 n,
    const in vec3 viewDir, const in vec3 coatNormal, const in PhysicalMaterial m,
    inout ReflectedLight result) {
  RE_Direct_Physical(source,pos,n,viewDir,coatNormal,m,result);
  float rear=max(0.,-dot(n,source.direction));
  float forward=max(0.,-dot(source.direction,viewDir));
  vec3 tint=m.diffuseColor*vec3(.186,.151,.138);
  result.directDiffuse+=source.color*tint*RECIPROCAL_PI*rear*(.64+.54*forward*forward);
}
#undef RE_Direct
#define RE_Direct RE_Woven
`)
}
