import { receiveShade } from './shade.ts'
import { lighting } from './lights.ts'
import { optics, uniforms } from './water.ts'

export const surfaceVS = `#version 300 es
${uniforms}
${lighting}
layout(location=0) in vec3 point;
layout(location=1) in vec3 normal;
layout(location=2) in vec3 albedo;
layout(location=3) in vec3 info;
layout(location=4) in vec2 flex;
layout(location=5) in vec4 center;
layout(location=6) in vec4 pose;
uniform mat4 modelMatrix;
#if defined(OCCLUDER) || defined(REFLECTION)
uniform mat4 projectionMatrix, viewMatrix;
#endif
uniform bool uInstanced;
out vec3 vPoint, vNormal, vColor, vHaze;
out vec3 vUv;
flat out int vMat;

vec3 place(vec3 p, vec2 a, vec2 b) {
  vec3 q = vec3(b.x*p.x-b.y*p.y,b.y*p.x+b.x*p.y,p.z);
  return vec3(a.x*q.x+a.y*q.z,q.y,a.x*q.z-a.y*q.x);
}

void main() {
  vec3 p = point;
  vec3 n = normal;
  int mat = int(info.x+.5);
  vMat = mat;
  vUv = vec3(info.yz,flex.y);
  vColor = albedo;
  if(uInstanced) {
    float cycle = t*(2.35 + 2.6/(.18+center.w)) + pose.z;
    if(mat>=5 && mat<=7) {
      float tail = max(0.,.31-p.x);
      float phase = cycle + p.x*5.8;
      p.z += sin(phase)*tail*tail*.21;
      p.y += cos(phase*.5)*flex.x*.036;
      n.x -= .53*tail*n.z*cos(phase);
    } else if(mat==18) {
      float tail = max(0.,.23-p.x);
      p.y += sin(t*1.8+pose.z+p.x*5.15)*tail*tail*.26;
    } else if(mat==8) {
      p.y += flex.x*sin(t*2.22+pose.z-abs(p.z)*3.15);
      n.z -= sign(p.z)*flex.x*.5*cos(t*2.22+pose.z-abs(p.z)*3.15);
    } else if(mat==9) {
      float pulse = .5+.5*sin(t*2.4+pose.z);
      p.xz *= 1.-.16*pulse;
      p.y *= 1.+.13*pulse;
      p.x += flex.x*sin(t*2.1+point.y*5.+pose.z);
    }
    vec2 a = vec2(cos(pose.x),sin(pose.x));
    vec2 b = vec2(cos(pose.y),sin(pose.y));
    p = center.xyz + place(p*center.w,a,b);
    n = place(n,a,b);
    vColor *= pose.w;
    if(mat==3 || mat==17) {
      float w = sin(t*.97+(center.x+uEye.x)*wave(.52)+(center.z+uEye.z)*wave(.6)+point.y*3.+pose.z*.14);
      float bend = center.w*flex.x;
      p.xz += vec2(.103+.087*w,.057*cos(t*.83+point.y*2.6+pose.z)) * bend;
      n.x += w*.18;
    }
  }
  p += modelMatrix[3].xyz;
#if defined(OCCLUDER) || defined(REFLECTION)
  vPoint=p;
  vNormal=n;
  gl_Position=projectionMatrix*viewMatrix*vec4(p,1.);
#else
  vPoint = p;
  vHaze = vec3(0.);
  if(uCount>0 && depth>40.) {
    float d = max(length(p),.001);
    vHaze = scatterLights(p/d,d);
  }
  vNormal = n;
  float z = dot(p,uForward);
  float near = .052;
  float far = uFrame.z*2.2;
  gl_Position = vec4(dot(p,uRight)/uScale.x, dot(p,uUp)/uScale.y,
    ((far+near)*z-2.*near*far)/(far-near),z);
#endif
}`

export const focusLight = `
float caustic(vec3 p, float h) {
  if(uFocused>0 && depth<51.) {
    vec2 ray=(p.xz+uSun.xz*(h/uSun.y))*(1./16.);
    float blur=clamp(.41+.068*h,.55,2.65);
    float concentration=textureLod(uFocus,ray,blur).r*7.4074;
    float weight=smoothstep(.12,2.4,h)*exp(-.048*h);
    return clamp(concentration-1.,-.78,2.91)*weight*.442*(1.-smoothstep(36.,51.,depth));
  }
  vec2 q = (p.xz-uSun.xz*p.y*.57)*.125;
  vec2 drift = vec2(t*.018,-t*.009);
  vec2 disp = texture(uAtlas,q*(184./512.)+drift*.44).rg-.5;
  float a = texture(uAtlas,q+disp*.14+drift).b;
  float b = texture(uAtlas,q.yx*(353./512.)-drift+disp*.13).b;
  return (a*.68+b*.41+1.35*a*b) * exp(-.048*h)*(uFrame.w<.5?1.:smoothstep(51.,65.,depth));
}
`

export const surfaceFS = `#version 300 es
${receiveShade}
${uniforms}
${optics}
${lighting}
in vec3 vPoint, vNormal, vColor, vHaze;
in vec3 vUv;
flat in int vMat;
out vec4 pixel;

${focusLight}

// Blend the dominant rock planes. A single diagonal projection turned cliffs
// into vertical streaks whenever the two texture axes approached alignment.
vec4 strata(vec3 p, vec3 w) {
  return texture(uAtlas,p.zy)*w.x + texture(uAtlas,p.xz)*w.y + texture(uAtlas,p.xy)*w.z;
}

vec3 pigment(vec3 c, vec2 uv, int kind) {
  float y = cos(uv.x*6.2831853);
  float v = uv.y;
  vec3 ink = vec3(.025,.037,.081);
  if (kind==2) {
    float x = v+.084*y+.021*sin(4.*y);
    float d = min(abs(x-.831)-.053,abs(x-.47)-.084);
    c = mix(vec3(.99,.695,.032),vec3(.98,.941,.87),smoothstep(.33,.365,x));
    c = mix(ink,c,smoothstep(-.006,.009,min(d,x-.176)));
  }
  if (kind==3) {
    float crest = .25+.37*sin(v*4.);
    float d = min(abs(y-crest)-.212,abs(y+.18-v*.8)-.107);
    c = mix(c,ink,(1.-smoothstep(.0,.034,d))*(1.-smoothstep(.68,.715-clamp(y*.025,-.021,.021),v)));
  }
  if (kind==4) {
    float stripe = abs(y-.26-.17*cos(7.*v));
    c = mix(c,vec3(.96,.158,.383),1.-smoothstep(.105,.17,stripe));
    c = mix(c,vec3(.97,.88,.28),1.-smoothstep(.05,.084,abs(y+.076)));
    c = mix(c,vec3(.19,.29,.83),smoothstep(.65,.91,v)*(.45+.41*cos(13.*y+27.*v)));
  }
  if (kind==5) {
    float x = v+.03*cos(5.*y);
    float d = min(min(abs(x-.165),abs(x-.48)-.037),abs(x-.8));
    c = mix(ink,c,smoothstep(.066,.078,d));
    c = mix(vec3(1.,.98,.96),c,smoothstep(.042,.053,d));
  }
  return c;
}

vec3 material(vec3 p, inout vec3 n, inout float gloss, inout float glow) {
  vec3 c = vColor;
  vec2 uv = vUv.xy;
  vec2 q = p.xz+vec2(.63,.85)*p.y;
  if (vMat==0 || vMat==1) {
    vec3 weights = n*n;
    weights *= weights;
    weights /= max(dot(weights,vec3(1.)),.001);
    vec4 a = strata(p*cycles(.157),weights);
    vec4 b = strata(p*cycles(.69)+a.rgr*.08,weights);
    float stone = vMat==1 ? 1. : smoothstep(.51,.86,uv.y+.29*uv.x + a.g*.54 - .12);
    float grain = b.a;
    float sediment = sin(p.x*wave(4.8)+p.z*wave(16.2)+a.r*5.8+sin(p.z*wave(.57))*2.1+t*.003);
    float ripple = pow(.5+.5*sediment,3.);
    c *= vec3(1.14,.999,.905)*(.75+.248*a.r+.136*grain+.112*ripple);
    vec3 mineral = mix(vec3(.11,.17,.20),vec3(.68,.57,.47),
      smoothstep(.29,.72,a.r*.5+b.g*.5));
    float seam = smoothstep(.36,.48,abs(fract(.86*p.y+.2*a.g+.3*a.r)-.5));
    mineral *= .68+.51*grain+.22*b.g-.25*seam;
    float lichen = smoothstep(.52,.76,a.g*.64+b.r*.36+.12*(grain-.5));
    vec3 colony = mix(vec3(.29,.112,.21),vec3(.74,.37,.32),smoothstep(.27,.71,b.g));
    mineral = mix(mineral,colony,lichen*.73);
    mineral = mix(mineral, vec3(.31,.47,.262),smoothstep(.33,.78,b.g)*max(n.y,0.)*.71);
    c = mix(c,vMat==1 ? mineral*vColor*2.19 : mineral,stone);
    n = normalize(n + vec3((b.r-.5), (a.g-.5), (b.g-.5))*(.13+.91*stone)
      + vec3(.03,0.,.093)*(1.-stone)*sediment);
  } else if (vMat==2 || vMat==4) {
    vec4 a = texture(uAtlas,q*cycles(1.77));
    float pore = length(fract(q*46.+a.rg*.82)-.5);
    float cover = 1.-smoothstep(.016,.099,fwidth(q.x)+fwidth(q.y));
    c *= (.86+.32*a.g+.14*a.a) * (1.-cover*(.26-.26*smoothstep(.05,.33,pore)));
    c += vec3(.13,.04,.028)*smoothstep(.5,.84,a.g)*cover;
    n = normalize(n+(a.rgb-.45)*.35);
    glow = vMat==2 ? .12 : .05;
    gloss = .12;
  } else if (vMat==3 || vMat==17) {
    float vein = pow(max(0.,1.-abs(uv.x-.5)*10.),2.);
    c *= .74+.31*uv.y+.28*vein+.064*sin(uv.x*19.+uv.y*52.);
    glow = .102;
    gloss = .095;
  } else if ((vMat>=5 && vMat<=9) || vMat==18) {
    vec2 scales = fract(uv*vec2(54.,36.));
    float fleck = smoothstep(.43,.5,length(scales-.5));
    if (vMat==5 || vMat==18) {
      c = pigment(c,uv,int(vUv.z+.5))*(1.-.061*fleck);
      glow = .19;
    }
    if (vMat==6) { c *= .95+.05*sin(uv.x*71.); glow = .195; }
    gloss = vMat==7 ? .94 : .32;
    if (vMat==9) glow = .43;
  } else if (vMat>=10) {
    vec4 a = texture(uAtlas,q*cycles(.091));
    vec4 b = texture(uAtlas,q*cycles(.64));
    float crust = smoothstep(.6,.83,a.r*.55+b.r*.32+a.g*.2);
    if(vMat==13) { glow = 1.; return c; }
    if(vMat==14) { glow = .3; gloss = .7; }
    else if (vMat==11) { gloss = .36; c *= .8+.36*b.g; }
    else if (vMat==12 || vMat==15) { c *= .61+.37*a.r+.33*b.a; }
    else { gloss = .16; c *= .9+.15*b.r; }
    c = mix(c,vec3(.117,.214,.18),crust*.8);
    n = normalize(n+(b.rgb-.5)*(.046+crust*.63));
  }
  return c;
}

void main() {
  float d = length(vPoint);
  vec3 dir = vPoint/max(d,.001);
  vec3 p = vPoint + uEye;
  float h = max(0.,depth-vPoint.y);
  vec3 n = vNormal*inversesqrt(max(dot(vNormal,vNormal),.000001));
  if(dot(n,dir)>0.) n = -n;
  float gloss = .018, glow = 0.;
  vec3 color = material(p,n,gloss,glow);
  float up = sat(.52+.48*n.y);
  float occlusion = shadeAt(vPoint,n);
  float diffuse = max(.0,dot(n,uSun)) * (1.-occlusion*.93);
  float caustics = h<84. && day>.12 ? caustic(p,h) : 0.;
  vec3 sunColor = mix(vec3(1.,1.,.89),vec3(1.19,.77,.53),uSea.z);
  vec3 falloff = exp(-vec3(.029,.017,.012)*h);
  vec3 ambient = mix(vec3(.16,.266,.31),vec3(.46,.71,.75),up);
  vec3 light = (ambient + sunColor*diffuse*(.69+caustics*1.22)) * day * falloff;
  float dim = smoothstep(39.,198.,depth);
  if(uCount>0) light += radiance(vPoint,n,dir,gloss)*(.71+.83*dim);
  light += (vec3(.013,.034,.08)+dim*vec3(.044,.113,.134))*(.34+up);
  light += vec3(.058,.109,.171)*(1.-day)*(.38+up)*exp(-h*.044);
  light *= 1.-occlusion*(uShade==1?.34:.64);
  float beam = smoothstep(.79,.991,dot(dir,uForward)) * uFrame.y / (1.+.0096*d*d);
  light += vec3(1.35,1.28,1.09)*beam*(.21+max(0.,dot(-dir,n)));
  float edge = pow(1.-abs(dot(dir,n)),3.);
  float glint = pow(max(dot(reflect(-uSun,n),-dir),0.),27.)*(1.-occlusion);
  if(vMat==5 || vMat==6 || vMat==18) light += vec3(.29,.24,.21)*day*exp(-.04*h);
  if(vMat==2 || vMat==4 || vMat==3 || vMat==17) {
    float backscatter = max(.0,dot(dir,uSun));
    light += vec3(.44,.18,.097)*(.4+backscatter)*day*falloff;
  }
  if(vMat!=13 && vMat!=9 && vMat!=14)
    glow *= .02+.98*day*exp(-.02*h);
  vec3 col = color * mix(light,vec3(1.),glow)*min(vUv.z,1.1);
  col += gloss*(glint+.27*edge)*(day*falloff+beam);
  col += glow*color*.24;
  vec3 haze = seaHue(dir);
  float density = mix(.023 + .022*uSea.w,.0085+.011*uSea.w,dim);
  float scatter = max(.32,1.-.61*glow);
  vec3 pass = exp(-vec3(1.46,.83,.72)*d*density*scatter);
  pass *= 1.-smoothstep(.53,1.,d/uFrame.z);
  col = mix(haze,col,pass);
  col += vHaze;
  col += shafts(dir,d) + lampHaze(dir,d);
  pixel = vec4(grade(col),1.);
}`
