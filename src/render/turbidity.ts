// A sheared horizontal stratum crossed by smaller drifting eddies.
// Independent wavelengths wrap exactly with the visual origin. Read
// the two continuous noise bands only. Blue contains a caustic lens.
export const turbidity=`
float cloud(vec3 p,float level) {
  vec2 q=vec2(dot(p,vec3(47.,173.,13.)),dot(p,vec3(-29.,-73.,41.)))/4096.;
  vec2 drift=vec2(.000473,-.000346)*t;
  vec2 layer=textureLod(uAtlas,q+drift,level).rg;
  float eddy=textureLod(uAtlas,vec2(dot(p,vec3(43.,-131.,-122.)),
                                   dot(p,vec3(117.,97.,69.)))/4096.-drift*.68,level+.72).g;
  return clamp((dot(layer,vec2(.55,.24))+.21*eddy-.5)*4.13,-1.,1.);
}

// A partial segment follows the surface in front of the observer.
// Limit the angular frequency of far samples. Front and rear strata
// have different influence on attenuation and the broad horizon tint.
vec2 deepLayers(vec3 dir,float d) {
  if(depth<36. || uFrame.w<.5) return vec2(0.);
  vec3 lengths=clamp((d-vec3(0.,14.,43.))/vec3(14.,29.,48.),0.,1.);
  float a=cloud(uEye+dir*lengths.x*7.,1.31);
  float b=lengths.y>0.?cloud(uEye+dir*(14.+14.5*lengths.y),2.03):0.;
  float c=lengths.z>0.?cloud(uEye+dir*(43.+24.*lengths.z),2.63):0.;
  vec3 mass=vec3(a,b,c)*lengths;
  float weight=smoothstep(36.,144.,depth)*(.87+.53*uSea.w);
  return vec2(dot(mass,vec3(.35,.42,.23)),dot(mass,vec3(.18,.3,.52)))*weight;
}

vec3 suspended(vec3 water,vec2 layers) {
  float abyss=smoothstep(146.,473.,depth);
  vec3 background=mix(vec3(1.),vec3(.249,.45,.512)+uZone.y*vec3(.13,.38,.328),abyss);
  return water*background*(1.+vec3(.252,.29,.245)*layers.y);
}

vec3 beamReturn(vec3 dir,float d,float beam) {
  float deep=smoothstep(64.,349.,depth);
  vec3 energy=vec3(.093,.129,.151);
  float width=beam*beam;
  float mass=1.-exp(-.08*d);
  if(deep>0. && beam>0.) {
    // A lens above and to one side of the light receives an uneven
    // return. No edge vignette. Obstructions terminate the path.
    float spread=dot(dir,uUp*.29+uRight*.194);
    float a=0.;
    if(uFrame.w>.5) {
      vec3 t0=uEye+dir*min(d*.44,3.3);
      vec3 t1=uEye+dir*min(d*.74,9.7);
      a=.64*cloud(t0,1.02)+.36*cloud(t1,1.38);
    }
    float drift=smoothstep(.63,.933,beam+.37*spread);
    float fade=smoothstep(.03,.981,beam+.37*spread);
    width=mix(width,beam*fade*(.744+.348*drift)*(1.+.61*a+1.104*spread),deep);
    energy=mix(energy,vec3(.021,.112,.151),deep);
    mass=mix(mass,1.-exp(-.113*d),deep);
  }
  return energy*width*mass*(.28+uSea.w*.93);
}
`
