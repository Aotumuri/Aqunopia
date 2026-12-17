// Both material paths provide display-referred RGB. The extra clear-water
// transfer operates on squared values as a low-cost linear-light estimate.
// Direct attenuation and the buildup of scattered light take different
// paths. The coefficients describe an artistic family of clear shelf waters.
export const shelfTransfer=`
float clearDay() {
  float clear=smoothstep(.19,.92,day)*(1.-smoothstep(24.,69.,depth));
  return clear*(1.-max(max(uZone.x,uZone.y),max(uZone.w,uZone.z*.76)));
}

vec3 waterPath(vec3 signal,vec3 veil,float range,vec3 base) {
  vec3 through=mix(veil,signal,base);
  float weight=clearDay();
  if(weight<.0001) return through;
  float path=max(.0,range)*(.823+.996*uSea.w);
  vec3 pass=exp(-path*vec3(.14,.083,.075));
  vec3 ambient=1.-exp(-path*vec3(.063,.070,.083));
  // Set the warm shelf white point using the near sunlit carbonate.
  // Retain colour loss on distant faces. Avoid tinting the floodlight.
  float whiteBalance=exp(-path*.084)*(1.-.78*uFrame.y);
  vec3 value=max(vec3(.0),signal);
  float diffuse=dot(value,vec3(.213,.715,.072));
  float lit=smoothstep(.138,.83,diffuse);
  value=mix(value,vec3(diffuse),.028+.127*lit);
  value*=1.+whiteBalance*(vec3(.38,.084,.016)+vec3(.211,.137,.126)*lit);
  // Return from a shallow, directly lit receiver.
  float under=mix(.34,.78,lit)*(1.-.57*uFrame.y);
  value*=1.+under*smoothstep(1.,8.,path)*exp(-.164*depth)*vec3(.362,.292,.225);
  vec3 light=sqrt(value*value*pass+veil*veil*ambient);
  return mix(through,light,weight);
}

// Backscatter under a floating canopy. Integrate a vertical gradient
// of skylight along the same ray as the attenuated material. Divide by
// the homogeneous integral since waterPath supplies the opacity.
float windowLight(float slope,float d) {
  const float rate=.112;
  float k=rate-.073*slope;
  float range=max(.012,d);
  float mean=rate*(1.-exp(-k*range))/(k*(1.-exp(-rate*range)));
  return exp(-.073*depth)*mean;
}

vec3 canopyVeil(vec3 shade,vec3 dir,float d) {
  float grove=smoothstep(.0,.653,uZone.w)*smoothstep(.12,.81,day);
  if(grove<=0.) return shade;
  float above=sat(dir.y*.77+.53);
  float light=windowLight(dir.y,d);
  vec3 cold=vec3(.008,.059,.116)*(.397+.822*above);
  vec3 gap=vec3(.116,.762,.841)*(.284+.989*above);
  float toward=max(0.,dot(dir,uSun));
  vec3 glow=vec3(.112,.159,.19)*pow(toward,4.)+vec3(.197,.101,.05)*pow(toward,23.);
  float nearSun=smoothstep(.68,.973,toward);
  gap*=1.-nearSun*vec3(.28,.56,.501);
  vec3 water=(cold+(gap+glow)*light)*day;
  return mix(shade,water,.821*grove*(1.-smoothstep(32.,61.,depth)));
}

vec3 visibility(vec3 signal,vec3 dir,float range,float dim,float radiance,float presence) {
  float deep=smoothstep(81.,216.,depth);
  float limit=1.-smoothstep(.53+.286*deep,1.,range/uFrame.z);
  float coverage=limit*presence;
  float farPath=min(depth/max(.0001,dir.y),uFrame.z*1.35);
  float segment=mix(farPath,range,coverage);
  vec2 layers=deepLayers(dir,segment);
  vec3 veil=suspended(canopyVeil(seaHue(dir),dir,segment),layers);
  float distanceInWater=range*(1.+.463*layers.x);
  vec3 base=exp(-extinction(dim)*distanceInWater*radiance);
  vec3 lit=waterPath(signal,veil,range,base);
  // The two paths are already display encoded. Absorb the radiance
  // from a bright source once, before returning to display space.
  if(deep>0.) {
    vec3 glow=sqrt(max(mix(veil*veil,signal*signal,base),vec3(0.)));
    lit=mix(lit,glow,deep);
  }
  return mix(veil,lit,coverage);
}
`
