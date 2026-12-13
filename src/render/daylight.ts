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
  vec3 pass=exp(-path*vec3(.158,.096,.081));
  vec3 ambient=1.-exp(-path*vec3(.048,.058,.079));
  // Set the warm shelf white point using the near sunlit carbonate.
  // Retain colour loss on distant faces. Avoid tinting the floodlight.
  float whiteBalance=exp(-path*.084)*(1.-.78*uFrame.y);
  vec3 value=max(vec3(.0),signal);
  float diffuse=dot(value,vec3(.213,.715,.072));
  float lit=smoothstep(.138,.83,diffuse);
  value=mix(value,vec3(diffuse),.034+.092*lit);
  value*=1.+whiteBalance*(vec3(.269,.026,.042)+vec3(.182,.11,.144)*lit);
  vec3 light=sqrt(value*value*pass+veil*veil*ambient);
  return mix(through,light,weight);
}

vec3 visibility(vec3 signal,vec3 dir,float range,float dim,float radiance,float presence) {
  float limit=1.-smoothstep(.53,1.,range/uFrame.z);
  float coverage=limit*presence;
  float farPath=min(depth/max(.0001,dir.y),uFrame.z*1.35);
  vec2 layers=deepLayers(dir,mix(farPath,range,coverage));
  vec3 veil=suspended(seaHue(dir),layers);
  float distanceInWater=range*(1.+.463*layers.x);
  vec3 base=exp(-extinction(dim)*distanceInWater*radiance);
  vec3 lit=waterPath(signal,veil,range,base);
  return mix(veil,lit,coverage);
}
`
