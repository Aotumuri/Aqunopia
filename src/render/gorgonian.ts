// xyz returns the out-of-plane displacement and its two derivatives.
// Evaluate both streamed and reduced fans in packed mesh coordinates.
export const fanCurrent=`
vec3 fanWarp(vec3 axis, vec2 origin, float seconds) {
  vec2 root=origin*.001533980788;
  float h=max(0.,axis.y);
  float phase=dot(root,vec2(323.,119.))+.827*seconds+axis.x*1.9+1.98*h;
  float angle=.061*sin(phase)+.028*sin(1.37*seconds+dot(root,vec2(-98.,261.)));
  return vec3(h*h*angle,.1159*h*h*cos(phase),h*(2.*angle+.12078*h*cos(phase)));
}`
