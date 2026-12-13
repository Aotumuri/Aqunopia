import { falloff, reachScale } from './lights.ts'

// Matching the Three spot's cone, range, decay and intensity keeps the
// incident flux independent of which fixture owns the local depth map.
// Cast surfaces also receive the broad pools and residual water bounce.
function direct(coated) {
  return `
{
vec3 fixturePoint=-vViewPosition*mat3(viewMatrix);
for(int j=0;j<${coated?'uCount':'uConeEnd'};j++) {
  ${coated?'':'if(uPeaks[j]<=0.) continue;'}
  vec4 region=uLights[j];
  vec3 towards=(region.xyz-fixturePoint)*region.w;
  float d2=dot(towards,towards);
  if(d2<${reachScale*reachScale}) {
    vec3 direction=towards*inversesqrt(max(.000001,d2));
    directLight.direction=mat3(viewMatrix)*direction;
    float pool=${coated?'6.81*(1.-smoothstep(.36,1.43,d2))/(1.+22.*d2)':'0.'};
    if(uPeaks[j]==0. && j==uFixture) pool*=1.-.94*uFixtureWeight;
    float energy=pool;
    if(uPeaks[j]>0.) {
      float edge=smoothstep(0.,1.,dot(uCones[j],vec4(direction,1.)));
      float visibility=j==uFixture?uFixtureWeight:0.;
      float beam=uPeaks[j]*edge*getDistanceAttenuation(sqrt(d2)/region.w,${reachScale}/region.w,${falloff});
      pool*=.06;
      energy=pool+(1.-visibility)*beam;
    }
    directLight.color=uColors[j]*energy;
    directLight.visible=true;
    RE_Direct(directLight,geometryPosition,geometryNormal,geometryViewDir,
      geometryClearcoatNormal,material,reflectedLight);
    ${coated?'reflectedLight.indirectDiffuse+=diffuseColor.rgb*uColors[j]*(.036*pool);':''}
  }
}
}
`
}

export function fixtures(shader,coated) {
  shader.fragmentShader=`
    uniform int uConeEnd;
    uniform vec4 uCones[6];
    uniform float uPeaks[6];
  `+shader.fragmentShader.replace('#include <lights_fragment_begin>',
    '#include <lights_fragment_begin>'+direct(coated))
}
