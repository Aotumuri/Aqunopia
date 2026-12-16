// The colour slot of these instances holds the bed exposure. Derive
// pigment variation from the phase, independently of loading and LOD.
export const loosePlacement=`
void seatFragment(inout vec3 p, inout vec3 pigment, vec4 origin, vec4 angles, int mat) {
  float water=(1.-smoothstep(.217,.474,uZone.x))*(1.-smoothstep(21.,42.,depth-origin.y));
  float weight=angles.w*water*(1.-smoothstep(2.13,3.94,length(p)));
  if(weight>0.) p.y+=weight*crust(p.xz+uEye.xz);
  float variety=.5+.5*cos(5.*angles.z+2.3);
  float blush=smoothstep(.12,.893,variety);
  if(mat==25) pigment*=mix(vec3(1.083,1.211,1.312),vec3(1.138,.719,.581),blush);
  else if(mat==24) pigment*=mix(vec3(.918,.861,.844),vec3(1.38,1.517,1.454),variety);
}
`

export const looseFinish=`
vec3 looseMaterial(vec3 p,inout vec3 n,inout float gloss) {
  vec3 c=vColor;
  if(vMat==25) {
    // Thin lamellae cross the stronger radial folds of a valve.
    float growth=1.-abs(2.*vUv.y-1.);
    vec4 ware=texture(uAtlas,(p.xz+p.y*vec2(.375,.46))*cycles(5.341));
    float trace=sin(183.*growth+1.21*ware.r+2.043*sin(26.5*growth));
    float close=1.-smoothstep(.009,.036,fwidth(growth));
    vec4 spot=texture(uAtlas,p.xz*cycles(1.727));
    float chalk=smoothstep(.297,.679,ware.g*.317+.467*spot.r+.216*spot.a);
    float bands=sin(growth*23.4+.53*sin(208.*vUv.x)+1.314*spot.g);
    float rust=smoothstep(.437,.814,spot.g+.139*bands+.38*(ware.g-.5));
    float inner=smoothstep(.48,.587,vUv.y);
    float edge=smoothstep(.871,.949,growth);
    float bleach=clamp(.112+.489*chalk+.304*edge+.171*inner-.331*rust,0.,1.);
    vec3 coat=mix(c,vec3(.934,.877,.834),bleach);
    coat=mix(coat,vec3(.54,.231,.125),rust*(1.-inner)*.461);
    gloss=.031+.063*inner+.027*chalk;
    n=carved(p,n,ware.g*.00033+ware.a*.000114+.000043*trace*close);
    return coat*(.886+.11*chalk+.071*bands+.058*trace*close+.226*(ware.a-.5));
  } else {
    vec4 pits=texture(uAtlas,(p.xz+p.y*vec2(.378,.71))*cycles(5.42));
    vec4 lime=texture(uAtlas,(p.xz+p.y*vec2(.71,.151))*cycles(1.32));
    float hole=smoothstep(.465,.691,.691*pits.r+.183*lime.g+.126*pits.a);
    n=carved(p,n,.00113*pits.g+.000213*pits.a-.00091*hole);
    gloss=.029*(1.-.68*hole);
    return c*(.398+.717*lime.r+.28*pits.g+.361*pits.a-.501*hole);
  }
}
`
