// A broad reflector sits below individually sloping scales. Use the
// refracted surface aperture as the bright part of the environment.
// The normal map carries the scale edges. Lean each patch of guanine
// with filtered, continuous grain, including across the two UV seams.
const scales=`
vec2 st=vMapUv;
float latitude=cos(6.2831853*st.y);
float shoulder=smoothstep(-1.,-.41,latitude)*(1.-smoothstep(.17,.868,latitude));
float plate=shoulder*smoothstep(.023,.23,st.x)*(1.-smoothstep(.883,.967,st.x));
vec2 rows=st*vec2(146.,84.);
float resolution=1.-smoothstep(.28,1.21,max(length(dFdx(rows)),length(dFdy(rows))));
vec3 grain=texture(uAtlas,vec2(st.x*.47,st.y)).rag-.5;
vec3 mottling=texture(uAtlas,st*vec2(.132,1.)+.137*grain.xy).rga-.5;
vec3 variation=mix(mottling*.41,grain,resolution);
roughnessFactor=clamp(roughnessFactor+plate*(variation.g*.16-.041),.188,.54);
metalnessFactor*=.089+.784*plate;
diffuseColor.rgb*=1.+plate*(.16*grain.x+.136*variation.y);
#include <lights_physical_fragment>
`

const radiance=`
vec3 gaze=-normalize(vViewPosition);
vec3 ray=reflect(gaze,normal)*mat3(viewMatrix);
float zenith=clamp(ray.y+.233*variation.x+.083*grain.z,-1.,1.);
float blur=.058+.126*(1.-resolution);
float aperture=smoothstep(.621-blur,.674+blur,zenith);
float horizon=exp(-9.*pow(abs(zenith-.147),2.));
float direct=max(0.,dot(ray,uSun)+.043*variation.z);
float flash=pow(min(1.,direct),46.)*aperture;
float face=abs(dot(gaze,normal));
float refraction=face*5.18+zenith*2.83+.643*variation.g+1.93*grain.r;
vec3 tint=vec3(.659,.923,.975)+vec3(.11,.085,.092)*cos(refraction+vec3(0.,1.77,3.72));
float localDepth=max(0.,uSea.x-(-vViewPosition*mat3(viewMatrix)).y);
float skylight=uSea.y*exp(-.033*localDepth);
float gleam=.187+.417*horizon+.817*aperture+2.16*flash;
float albedo=smoothstep(.046,.435,dot(diffuseColor.rgb,vec3(.26,.62,.12)));
float scatter=.244+.639*albedo;
vec3 down=vec3(.57,.845,.98)*skylight;
outgoingLight+=diffuseColor.rgb*down*scatter;
outgoingLight+=tint*(.036+.85*albedo)*plate*(1.+.51*variation.b)*gleam*skylight;
#include <opaque_fragment>
`

export function silver(shader) {
  shader.fragmentShader=shader.fragmentShader
    .replace('#include <lights_physical_fragment>',scales)
    .replace('#include <opaque_fragment>',radiance)
}
