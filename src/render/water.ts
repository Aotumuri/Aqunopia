import { lighting } from './lights.ts'

export const uniforms = `
precision highp float;
uniform vec3 uRight, uUp, uForward, uSun;
uniform vec2 uScale;
uniform vec3 uEye;
uniform vec4 uSea; // depth, daylight, amber, turbidity
uniform vec4 uFrame; // elapsed seconds, lamp, view distance, optical detail
uniform vec4 uZone; // cold, heat, forest, current
uniform sampler2D uAtlas;
#define t uFrame.x
#define day uSea.y
#define depth uSea.x
float sat(float x){return clamp(x,0.,1.);}
// Match the 4096 m floating origin used for periodic surface detail.
float cycles(float f){return floor(f*4096.+.5)/4096.;}
vec2 cycles(vec2 f){return floor(f*4096.+.5)/4096.;}
float wave(float f){return cycles(f/6.2831853)*6.2831853;}
`

export const optics = `
vec3 seaHue(vec3 dir) {
  float above = sat(dir.y*.88+.46);
  float clear = exp(-depth*.009);
  vec3 shallow = mix(vec3(.006,.108,.282),vec3(.026,.75,.81),pow(above,1.25));
  vec3 blue = mix(vec3(.008,.035,.108),vec3(.016,.32,.59),above);
  vec3 tone = mix(blue,shallow,exp(-depth*.032));
  tone = mix(tone, tone*vec3(1.65,1.06,.68),uZone.z*.88);
  tone = mix(tone, vec3(.24,.64,.76)*(.29+above*.65),uZone.x*.63);
  tone = mix(tone, vec3(.13,.18,.25)*(.58+above*.44),uZone.y*.74);
  float mu = max(dot(dir,uSun),0.);
  vec3 scatter = vec3(.123,.267,.241) * pow(mu,5.) + vec3(.72,.66,.45)*pow(mu,52.);
  vec3 gold = mix(vec3(1.),vec3(1.48,.87,.65),uSea.z);
  vec3 moon = vec3(.052,.099,.205)*pow(above,2.)*(1.-day)*exp(-depth*.041);
  float dim = smoothstep(63.,363.,depth);
  vec3 residual = mix(vec3(.003,.01,.023),vec3(.011,.048,.088)*(.56+.97*above),dim);
  return residual + moon + (tone + scatter*exp(-depth*.024)) * gold
     * (.04+.96*clear) * (.082+.918*day);
}

// Integrate low frequency stripes in two planes perpendicular to the sun.
// Directional foreshortening broadens their feet without screen-space billboards.
vec3 shafts(vec3 dir, float d) {
  float k = day*exp(-.039*depth);
  if (k<.008 || uFrame.w<.5) return vec3(0.);
  vec3 side = normalize(cross(uSun,vec3(0.,1.,0.)));
  vec3 up = cross(side,uSun);
  vec2 p = vec2(dot(dir,side),dot(dir,up));
  vec2 uv = p/(.28 + abs(p.y));
  vec2 drift = uEye.xz*cycles(.009) + vec2(t*.003,-t*.002);
  vec2 bands = texture(uAtlas,uv*vec2(.84,.058)+drift).rg;
  float fine = texture(uAtlas,uv*vec2(2.27,.11)-drift*.65).g;
  float streak = smoothstep(.39,.78,bands.x*.65+bands.y*.16+fine*.19);
  float layers = smoothstep(.46,.85,fine*.73+bands.y*.27);
  float around = .14 + .86*pow(max(dot(dir,uSun),0.),2.);
  float fade = (1.-exp(-d*.13))*smoothstep(-.85,.32,dir.y);
  return vec3(.51,.93,1.) * (.3*streak+.09*layers+.015*fine) * k*around*fade;
}

vec3 lampHaze(vec3 dir, float d) {
  float beam = smoothstep(.81,.99,dot(dir,uForward));
  return vec3(.093,.129,.151)*beam*beam*uFrame.y*(1.-exp(-.08*d))*(.28+uSea.w*.93);
}

vec3 grade(vec3 c) {
  c = max(c,vec3(0.));
  c *= 1.08;
  vec3 excess = max(vec3(0.),c-.67);
  return min(c,vec3(.67)) + .33*excess/(.33+excess);
}
`

export const backgroundVS = `#version 300 es
precision highp float;
out vec2 uv;
void main(){
  uv = vec2(gl_VertexID==1 ? 3.:-1., gl_VertexID==2 ? 3.:-1.);
  gl_Position = vec4(uv,1.,1.);
}`

export const backgroundFS = `#version 300 es
${uniforms}
${optics}
${lighting}
in vec2 uv;
out vec4 pixel;

vec2 ripples(vec2 p) {
  vec2 drift = vec2(t*.014,-t*.011);
  vec2 flow = texture(uAtlas,p*cycles(.043)+drift*.19).rg-.5;
  vec2 a = texture(uAtlas,p*cycles(vec2(.066,.128))+drift*.51+flow*.14).rg;
  vec2 b = texture(uAtlas,p.yx*cycles(vec2(.21,.094))-drift*.77+a*.095).rg;
  vec2 c = texture(uAtlas,p*cycles(vec2(.18,.57))+drift+b*.071).gr;
  return (a-.5)*.57 + (b-.5)*.35 + (c-.5)*.18;
}
void main(){
  vec3 dir = normalize(uForward + uRight*uv.x*uScale.x + uUp*uv.y*uScale.y);
  vec3 col = seaHue(dir);
  float surf = depth/max(.0001,dir.y);
  float distanceToWater = min(surf,uFrame.z*1.35);
  if (dir.y > .005 && surf < uFrame.z*1.45) {
    vec2 xz = uEye.xz + dir.xz*surf;
    vec2 w = ripples(xz);
    vec3 n = normalize(vec3(w.x,1.,w.y));
    float facing = max(0.,dot(dir,n));
    float snell = smoothstep(.61,.689,facing);
    float foam = smoothstep(.56,.97, dot(dir,normalize(uSun+vec3(w.x,-length(w),w.y))));
    float ripple = sat(.45+1.64*w.y-.31*w.x);
    vec3 reflectSea = mix(vec3(.004,.091,.196),vec3(.028,.7,.76),ripple);
    vec3 windowLight = mix(vec3(.31,.86,.98),vec3(1.13,1.17,1.14),.23+foam*.64);
    vec3 glint = vec3(1.,.982,.84)*(.78*pow(foam,6.)*smoothstep(.35,.89,ripple)
       + 1.75*pow(max(dot(dir,normalize(uSun+vec3(w.x,0.,w.y)*.47)),0.),410.));
    float halo = pow(max(dot(dir,uSun),0.),21.);
    vec3 sea = mix(reflectSea,windowLight,snell) + glint + halo*vec3(.17,.21,.19)*(.4+ripple);
    sea *= mix(vec3(1.),vec3(1.35,.81,.62),uSea.z)*(.06+.94*day);
    sea += vec3(.063,.14,.26)*(1.-day)*(.31+ripple*.42+foam*pow(foam,8.)*.86);
    float clarity = exp(-surf*(.021+.012*uSea.w));
    col = mix(col,sea,clarity * smoothstep(.0,.17,dir.y));
  }
  if(uCount>0 && depth>40.) col += scatterLights(dir,distanceToWater);
  col += shafts(dir,distanceToWater) + lampHaze(dir,distanceToWater);
  pixel = vec4(grade(col),1.);
}`
