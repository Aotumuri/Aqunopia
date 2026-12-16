import { bladeTurn } from '../geometry/wake.ts'

// Use material distance along a particular sheet. Each section
// turns around the preceding part, preserving the folded rest shape.
// The whole sheet can then turn about its mouth in the visitor's wake.
export const bendAttributes=`
attribute vec4 _hinge;
attribute vec4 _flex1;
attribute vec4 _flex2;
attribute vec4 _tip;
`

export function curl(strap) {
  return `
    vec3 arm=position-_hinge.xyz;
    float azimuth=3.14159265*_hinge.w;
    float surfacePull=smoothstep(.826,.947,_hinge.y);
    vec3 pole=normalize(vec3(-sin(azimuth)*(1.-surfacePull),${strap?'.58':'.12'}+surfacePull,cos(azimuth)*(1.-surfacePull)));
    float pulse=dot(root,vec2(147.,-213.))+_hinge.y*25.33+azimuth*1.075+
      1.192*response+dot(_hinge.xz,vec2(48.21,-21.12));
    float age=clamp((_flex1.w-uv.y)/(_flex1.w-_flex2.w),0.,1.);
    vec3 stations=vec3(.043,.353,.693);
    vec3 gate=smoothstep(vec3(.0,.202,.534),vec3(.156,.509,.853),vec3(age));
    vec3 angles=vec3(.11,.173,.209)*sin(1.836*clock+pulse-stations*2.84);
    angles+=vec3(.017,.032,.051)*sin(3.199*clock-.834*pulse-stations*6.25);
    vec3 wave=angles*${strap?'.782':'1.'};
    angles=wave*gate;
    // All three rotations share an axis. Accumulate their angles
    // and transform the span between successive joints once.
    angles.y+=angles.x;
    angles.z+=angles.y;
    vec3 sv=sin(angles),cv=1.-cos(angles);
    mat3 twist=mat3(0.,pole.z,-pole.y,-pole.z,0.,pole.x,pole.y,-pole.x,0.);
    mat3 squareTwist=twist*twist;
    mat3 first=mat3(1.)+sv.x*twist+cv.x*squareTwist;
    mat3 second=mat3(1.)+sv.y*twist+cv.y*squareTwist;
    mat3 follow=mat3(1.)+sv.z*twist+cv.z*squareTwist;
    vec3 travel=follow*arm+(first-second)*(_flex1.xyz-_hinge.xyz)+
      (second-follow)*(_flex2.xyz-_hinge.xyz);
  `
}

export const curledNormal=`
    objectNormal=follow*objectNormal;
    #ifdef USE_TANGENT
      objectTangent=follow*objectTangent;
    #endif
`

// Estimate the passing force over three segments of the curved midrib.
// The entire sheet turns around its own attachment. The proximal part
// blends into the float. Soften the lever near zero to avoid snapping.
export function swivel(strap) {
  return `
    vec3 atPin=instanceMatrix[3].xyz*rotation+point*size;
    float reach=${Math.sqrt(bladeTurn.radius2)}+${bladeTurn.extent}*size;
    mat3 slip=mat3(1.);
    if(dot(atPin,atPin)<reach*reach) {
      vec3 bends=wave;
      bends.y+=bends.x;
      bends.z+=bends.y;
      // A proximal contact can whip a distant tip. Include the free
      // length of a blade in the resistance to both turns.
      float lengthToTip=size*length(_tip.xyz-_hinge.xyz);
      // A long buoyant crown tows the strap in its own direction
      // in the swell. A deeper crown gives more to a broadside load.
      ${strap?'float lee=smoothstep(1.5,3.5,-uEye.y-instanceMatrix[3].y-size*_hinge.y);':''}
      vec3 curr=vec3(0.);
      vec2 level=vec2(0.);
      float weight=0.,torque=0.;
      for(int i=0;i<3;i++) {
        vec3 rest=i==0?_flex1.xyz-_hinge.xyz:i==1?_flex2.xyz-_flex1.xyz:_tip.xyz-_flex2.xyz;
        vec3 seg=size*(rest+sin(bends[i])*(twist*rest)+(1.-cos(bends[i]))*(squareTwist*rest));
        float f=clamp(-dot(atPin+curr,seg)/max(.000001,dot(seg,seg)),0.,1.);
        vec3 lever=curr+f*seg;
        vec3 closest=atPin+lever;
        float mass=max(0.,1.-dot(closest,closest)/${strap?bladeTurn.strap:bladeTurn.branch});
        float r2=dot(lever.xz,lever.xz);
        float bearing=sqrt(${strap?'.082':'.104'}+r2);
        float side=dot(atPin.xz,vec2(lever.z,-lever.x))/bearing;
        // The longer straps trail towards the axis of their stipe.
        ${strap?'side+=(.335*sin(azimuth)+.074*cos(azimuth))*(1.-.54*lee*smoothstep(.86,1.58,bearing));':''}
        float direction=side*inversesqrt(${strap?'.164':'.17'}+side*side+.009*r2);
        float moment=max(${strap?'0.632':'0.774'}*lengthToTip,bearing);
        float turn=min(${bladeTurn.angle},${strap?'1.058':'1.086'}/(.37+moment));
        float trim=tanh(${strap?'2.815*atPin.y':'3.165*closest.y'})*${strap?'0.88':'1.082'}/(.33+moment);
        float w=mass*mass;
        level+=trim*w*w*lever.xz/bearing;
        torque+=turn*direction*w*w;
        weight+=w;
        curr+=seg;
      }
      float swing=torque/max(.0001,weight)*smoothstep(.0,.083,age);
      float ca=cos(swing),sa=sin(swing);
      slip=mat3(ca,0.,-sa,0.,1.,0.,sa,0.,ca);
      float force=length(level);
      if(force>.00001) {
        vec3 axis=vec3(-level.y,0.,level.x)/force;
        float lift=min(.612,force/weight)*smoothstep(.016,.133,age);
        float room=-(uEye.y+instanceMatrix[3].y)/size-1.-(point.y-_hinge.y);
        lift=min(lift,_tip.w+max(0.,room)/${bladeTurn.lever});
        mat3 tilt=mat3(0.,axis.z,0.,-axis.z,0.,axis.x,0.,-axis.x,0.);
        slip=slip*(mat3(1.)+sin(lift)*tilt+(1.-cos(lift))*tilt*tilt);
      }
    }
  `
}

export const swivelNormal=`
  objectNormal=slip*objectNormal;
  #ifdef USE_TANGENT
    objectTangent=slip*objectTangent;
  #endif
`
