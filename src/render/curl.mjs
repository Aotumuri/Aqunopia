import { bladeTurn } from '../geometry/wake.ts'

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

// Sweep a short sheet aside without squeezing its edges together.
// Estimate the passing distance to its midrib after the support bends.
// Evaluate one rotation for the whole sheet, also in the shadow pass.
export const swivel=`
  vec3 atPin=instanceMatrix[3].xyz*rotation+point*size;
  vec2 bearing=vec2(cos(azimuth),sin(azimuth));
  float reach=clamp(-dot(atPin.xz,bearing),0.,size*${bladeTurn.span});
  vec3 closest=atPin+vec3(bearing.x,0.,bearing.y)*reach;
  float influence=max(0.,1.-dot(closest,closest)/${bladeTurn.radius2});
  float lateral=dot(atPin.xz,vec2(bearing.y,-bearing.x));
  float deflection=lateral*inversesqrt(${bladeTurn.softness}+lateral*lateral);
  float swing=${bladeTurn.angle}*influence*influence*deflection;
  float ca=cos(swing),sa=sin(swing);
  mat3 slip=mat3(ca,0.,-sa,0.,1.,0.,sa,0.,ca);
`

export const swivelNormal=`
  objectNormal=slip*objectNormal;
  #ifdef USE_TANGENT
    objectTangent=slip*objectTangent;
  #endif
`
