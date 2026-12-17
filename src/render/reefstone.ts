export const reefstone=`
// Old breaks hold darker detritus under a thin layer of pink crust.
// Only the younger part of a lip carries the pale active growth edge.
vec3 wornShelf(vec3 p,inout vec3 n,inout float gloss) {
  vec3 w=n*n;
  w*=w;
  w/=max(dot(w,vec3(1.)),.001);
  vec4 a=strata(p*cycles(1.271),w);
  vec4 b=strata(p*cycles(4.99)+.036*a.ggr,w);
  vec4 c=strata(p*cycles(14.249)+.013*b.agr,w);
  float pink=smoothstep(.49,.687,.451*a.g+.342*b.r+.254*c.g);
  float pore=1.-smoothstep(.33,.443,.549*c.r+.237*b.g+.214*a.a);
  float raised=smoothstep(.59,.71,.618*b.g+.382*c.g);
  float bloom=smoothstep(.431,.713,.586*a.r+.271*c.g+.216*b.a);
  float lip=1.-smoothstep(.017,.123,abs(vUv.y-.528+.301*(b.r-.52)));
  float margin=lip*smoothstep(.472,.613,.51*a.g+.49*b.g);
  float ochre=smoothstep(.477,.658,.586*a.r+.332*b.g+.127*c.a);
  vec3 upper=vColor*mix(vec3(.572,.827,.531),vec3(1.454,.961,.427),ochre);
  vec3 c1=mix(vColor,upper,bloom);
  c1=mix(c1,vColor*vec3(1.234,.485,.68),pink*.916);
  c1=mix(c1,vec3(.891,.724,.589),margin*.624);
  c1*=.763+.304*a.r+.271*b.g-.463*pore+.219*raised-.105*(1.-smoothstep(-.5,.43,n.y));
  float relief=.0081*a.g+.0056*b.r+.00148*c.g+.0004*c.a-.00241*pore+.0014*raised+.0016*margin;
  n=carved(p,n,relief);
  gloss=.039;
  return weathered(p,w,n,gloss,c1,cycles(.953),.752,dFdx(vPoint),dFdy(vPoint));
}
`
