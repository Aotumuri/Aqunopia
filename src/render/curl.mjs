// Rotate a sheet about its attachment. The rotation varies with radius,
// so a travelling bend leaves the mouth fixed. Bias motion along the
// surface for supported blades. All coordinates are local to one shoot.
export function curl(strap) {
  return `
    vec3 arm=position-_hinge.xyz;
    float radial=max(.000001,length(arm));
    float azimuth=3.14159265*_hinge.w;
    float surfacePull=smoothstep(.826,.947,_hinge.y);
    vec3 pole=normalize(vec3(-sin(azimuth)*(1.-surfacePull),${strap?'.58':'.12'}+surfacePull,cos(azimuth)*(1.-surfacePull)));
    float pulse=dot(root,vec2(147.,-213.))+_hinge.y*25.33+azimuth*1.075+
      1.192*response+dot(_hinge.xz,vec2(48.21,-21.12));
    float flex=clamp(radial*${strap?'13.':'27.'},0.,1.);
    float freeEnd=.582+.418*flex*flex*(3.-2.*flex);
    float flexibility=.418*6.*flex*(1.-flex)*${strap?'13.':'27.'};
    vec2 freq=${strap?'vec2(10.5,31.2)':'vec2(24.6,76.4)'};
    vec2 phases=clock*vec2(1.836,3.199)+pulse*vec2(1.,-.834)-freq*radial;
    vec2 energy=${strap?'vec2(.067,.014)':'vec2(.116,.019)'};
    float wave=dot(energy,sin(phases));
    float tilt=freeEnd*wave;
    float rate=flexibility*wave-freeEnd*dot(energy*freq,cos(phases));
    vec3 turn=cross(pole,arm);
    vec3 change=arm*(rate/radial);
    mat3 twist=mat3(0.,pole.z,-pole.y,-pole.z,0.,pole.x,pole.y,-pole.x,0.);
    mat3 follow=mat3(1.)+sin(tilt)*twist+(1.-cos(tilt))*twist*twist;
    vec3 tissue=_hinge.xyz+follow*arm;
  `
}

// The differential of a radial rotation is a rotation times a shear.
// Its inverse transpose simplifies because the rotation is tangent to
// the sphere and the gradient is radial.
export const curledNormal=`
    objectNormal=follow*(objectNormal-change*dot(turn,objectNormal));
    #ifdef USE_TANGENT
      objectTangent=follow*(objectTangent+turn*dot(change,objectTangent));
    #endif
`
