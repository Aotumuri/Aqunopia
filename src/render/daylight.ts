// Both material paths provide display-referred RGB. The extra clear-water
// transfer operates on squared values as a low-cost linear-light estimate.
// Direct attenuation and the buildup of scattered light take different
// paths. The coefficients describe an artistic family of clear shelf waters.
export const shelfTransfer=`
// Four equal segments through a finite section of productive water.
// Use the exact local value over the last arm's length. Continue very
// long rays with the mean up to 96 m instead of clamping to a bank.
// x integrates extinction. y favours scattered light close to the eye.
vec2 concentrationAlong(vec3 dir,float range) {
  if(uColumnUV.z==0. || range<=2.) return vec2(uZone.w);
  vec2 stepUV=dir.xz*(min(range,96.)*.25*uColumnUV.z);
  vec2 p=uColumnUV.xy+.5*stepUV;
  vec4 samples=vec4(textureLod(uColumns,p,0.).r,textureLod(uColumns,p+stepUV,0.).r,
    textureLod(uColumns,p+2.*stepUV,0.).r,textureLod(uColumns,p+3.*stepUV,0.).r);
  float decay=exp(-.078*.25*min(range,96.));
  vec4 weights=vec4(1.,decay,decay*decay,decay*decay*decay);
  float front=dot(samples,weights)/dot(weights,vec4(1.));
  front=mix(front,uZone.w,.345*smoothstep(18.,96.,range));
  return mix(vec2(uZone.w),vec2(dot(samples,vec4(.25)),front),smoothstep(2.,9.,range));
}

float clearDayAt(float concentration) {
  float clear=smoothstep(.19,.92,day)*(1.-smoothstep(24.,69.,depth));
  return clear*(1.-max(max(uZone.x,uZone.y),max(concentration,uZone.z*.76)));
}

float clearDay() { return clearDayAt(uZone.w); }

vec3 waterPath(vec3 signal,vec3 veil,float range,vec3 base,float column) {
  vec3 through=mix(veil,signal,base);
  float weight=clearDayAt(column);
  if(weight<.0001) return through;
  float path=max(.0,range)*(.823+.996*uSea.w);
  vec3 pass=exp(-mix(path*vec3(.14,.083,.075),range*vec3(.32,.204,.182),column));
  vec3 ambient=1.-exp(-mix(path*vec3(.063,.070,.083),range*vec3(.11,.129,.14),column));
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

// Skylight falls faster below a bloom. Integrate a vertical gradient
// of skylight along the same ray as the attenuated material. Divide by
// the homogeneous integral since waterPath supplies the opacity.
float windowLight(float slope,float d,float grove) {
  float rate=mix(.061,.112,grove);
  float fall=mix(.041,.072,grove);
  float k=rate-fall*slope;
  float range=max(.012,d);
  float mean=rate*(1.-exp(-k*range))/(k*(1.-exp(-rate*range)));
  return exp(-fall*depth)*mean;
}

vec3 canopyVeil(vec3 dir,float d,float column) {
  vec3 shade=seaHue(dir,column);
  float grove=smoothstep(.0,.741,column);
  float ledge=.476*smoothstep(7.,24.,depth)*(1.-smoothstep(44.,84.,depth));
  float amount=max(ledge,grove*(1.-smoothstep(32.,61.,depth)))*
    smoothstep(.12,.81,day)*(1.-smoothstep(.04,.71,max(uZone.x,uZone.y)));
  if(amount<=0.) return shade;
  float above=sat(dir.y*.77+.53);
  float light=windowLight(dir.y,d,grove);
  vec3 cold=mix(vec3(.003,.033,.126),vec3(.008,.063,.122),grove)*(.411+.759*above);
  vec3 lagoon=mix(vec3(.027,.563,.947),vec3(.046,.712,.866),smoothstep(.19,.59,uSea.w));
  vec3 gap=mix(lagoon,vec3(.112,.752,.824),grove)*(.338+.915*above);
  float toward=max(0.,dot(dir,uSun));
  vec3 glow=vec3(.112,.159,.19)*pow(toward,4.)+vec3(.197,.101,.05)*pow(toward,23.);
  float nearSun=smoothstep(.68,.973,toward);
  gap*=1.-nearSun*vec3(.28,.56,.501);
  vec3 water=(cold+(gap+glow)*light)*day;
  return mix(shade,water,.821*amount);
}

vec3 visibility(vec3 signal,vec3 dir,float range,float dim,float radiance,float presence) {
  float deep=smoothstep(81.,216.,depth);
  float limit=1.-smoothstep(.53+.286*deep,1.,range/uFrame.z);
  float coverage=limit*presence;
  float farPath=min(depth/max(.0001,dir.y),uFrame.z*1.35);
  float segment=mix(farPath,range,coverage);
  vec2 layers=deepLayers(dir,segment);
  vec2 column=concentrationAlong(dir,segment);
  vec3 veil=suspended(canopyVeil(dir,segment,column.y),layers);
  float distanceInWater=range*(1.+.463*layers.x);
  vec3 base=exp(-extinction(dim,column.x)*distanceInWater*radiance);
  vec3 lit=waterPath(signal,veil,range,base,column.x);
  // The two paths are already display encoded. Absorb the radiance
  // from a bright source once, before returning to display space.
  if(deep>0.) {
    vec3 glow=sqrt(max(mix(veil*veil,signal*signal,base),vec3(0.)));
    lit=mix(lit,glow,deep);
  }
  return mix(veil,lit,coverage);
}
`
