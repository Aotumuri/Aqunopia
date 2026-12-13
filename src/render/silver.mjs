// A broad reflector sits below the smaller, individually tilted scales.
// Use the refracted surface aperture as the bright part of the environment.
// Only resolved cells get sharp highlights. No view-independent emission.
const scales=`
vec2 st=vMapUv;
float latitude=cos(6.2831853*st.y);
float shoulder=smoothstep(-.89,-.46,latitude)*(1.-smoothstep(.19,.91,latitude));
float plate=shoulder*smoothstep(.023,.23,st.x)*(1.-smoothstep(.891,.977,st.x));
vec2 rows=st*vec2(106.,48.);
float resolution=1.-smoothstep(.28,1.21,max(length(dFdx(rows)),length(dFdy(rows))));
rows.x+=.5*floor(rows.y)+1.61*latitude*latitude;
vec3 chips=textureLod(uAtlas,(floor(rows)+.5)/256.,0.).rga-.5;
vec3 grain=texture(uAtlas,st*vec2(1.54,.83)).rag-.5;
vec3 variation=mix(grain*.67,chips,resolution);
roughnessFactor=clamp(roughnessFactor+plate*(variation.g*.23-.057),.16,.53);
metalnessFactor*=.31+.69*plate;
diffuseColor.rgb*=1.+plate*(.15*grain.x+.18*variation.y);
#include <lights_physical_fragment>
`

const radiance=`
vec3 gaze=-normalize(vViewPosition);
vec3 ray=reflect(gaze,normal)*mat3(viewMatrix);
float zenith=clamp(ray.y+.451*variation.x+.156*grain.z,-1.,1.);
float blur=.058+.126*(1.-resolution);
float aperture=smoothstep(.621-blur,.674+blur,zenith);
float horizon=exp(-10.*pow(abs(zenith-.28),2.));
float direct=max(0.,dot(ray,uSun)+.067*variation.z);
float flash=pow(min(1.,direct),46.)*aperture;
float face=abs(dot(gaze,normal));
float refraction=face*5.18+zenith*2.83+.643*variation.g+1.93*grain.r;
vec3 tint=vec3(.782,.908,.961)+vec3(.13,.085,.092)*cos(refraction+vec3(0.,1.77,3.72));
float localDepth=max(0.,uSea.x-(-vViewPosition*mat3(viewMatrix)).y);
float skylight=uSea.y*exp(-.033*localDepth);
float gleam=.151+.389*horizon+.78*aperture+2.6*flash;
float albedo=smoothstep(.024,.61,dot(diffuseColor.rgb,vec3(.26,.62,.12)));
outgoingLight+=tint*(.18+.82*albedo)*plate*(1.+.89*variation.b)*gleam*skylight;
#include <opaque_fragment>
`

export function silver(shader) {
  shader.fragmentShader=shader.fragmentShader
    .replace('#include <lights_physical_fragment>',scales)
    .replace('#include <opaque_fragment>',radiance)
}
