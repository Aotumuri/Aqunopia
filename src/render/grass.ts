// Flex is a blade-specific label. A coherent surge travels along a bed.
// Delay the tips, protect the sheath and turn the normal with the slope.
// Reuse the same motion in the shadow and reflection passes.
export const sway=`
  float seed=flex.x;
  vUv.x+=2.*seed;
  vUv.z=.61+.445*smoothstep(.016,.719,vUv.y);
  vec2 joint=vec2(mod(flex.y,1024.),floor(flex.y/1024.))*(1./1024.)-.5;
  vec3 root=center.xyz+place(vec3(joint.x,-.129,joint.y)*center.w,a,b);
  float h=sin(vUv.y*1.570796);
  float clock=t*.917+(center.x+uEye.x)*wave(.743)+(center.z+uEye.z)*wave(.479);
  float drift=clock+.22*sin(seed+pose.z)-h*(1.58+.347*cos(seed));
  float angle=(.777+.296*sin(drift)+.143*cos(seed+h*1.67))*h;
  vec2 forward=normalize(vec2(1.,.22+.276*sin(.77*clock-1.52*h+pose.z*.17)));
  float c=cos(angle),s=sin(angle);
  vec3 local=p-root;
  float along=dot(local.xz,forward);
  local.xz+=forward*(along*(c-1.)+s*local.y);
  local.y=c*local.y-s*along;
  // First terms of sinc(angle) for the chord of a bent arc.
  p=root+local*(1.-angle*angle*(.166667-.008333*angle*angle));
  float axis=dot(n.xz,forward);
  float tilt=2.*angle-h*h*(.361*cos(drift)+.193*sin(seed+h*1.67));
  n.xz+=forward*(axis*(cos(tilt)-1.)+sin(tilt)*n.y);
  n.y=cos(tilt)*n.y-sin(tilt)*axis;
`

// The three axes of variation are shared by a shoot, carried along
// each blade, and resolved only in the approach, respectively.
export const blade=`
  float seed=floor(.5*uv.x+.05);
  float width=uv.x-2.*seed;
  float axis=sin(uv.y*1.570796);
  float mask=1.-smoothstep(.08,.58,fwidth(width));
  vec2 st=vec2(width*.071,axis*3.2)+fract(seed*vec2(.2631,.741));
  vec4 film=texture(uAtlas,st);
  vec4 scars=texture(uAtlas,st*4.73+.042*film.rg);
  float edge=smoothstep(.398,.498,abs(width-.5));
  float veins=.5+.5*cos(6.283185*width*7.+.42*film.r);
  float faint=1.-smoothstep(.015,.107,fwidth(width));
  float salt=film.a*.29+film.g*.361+scars.g*.349;
  float settled=smoothstep(.196,.74,axis)*(.69+.31*cos(seed));
  float spots=smoothstep(.47,.69,salt)*settled;
  float dead=smoothstep(.74,.966,axis)*smoothstep(.48,.762,.64*film.r+.36*scars.g);
  c*=1.-mask*(.138*edge-.25*(film.r-.5))+.166*faint*(veins-.5);
  c=mix(c,vec3(.666,.465,.136),dead*.68);
  c=mix(c,vec3(.765,.682,.43),spots*.88);
  n=normalize(n+.162*mask*(vec3(scars.rg,film.g)-.5));
  gloss=.027+.022*film.g;
  glow=.066;
`
