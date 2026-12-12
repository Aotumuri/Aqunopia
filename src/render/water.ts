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
`

export const optics = `
vec3 seaHue(vec3 dir) {
  float above = sat(dir.y*.88+.46);
  float clear = exp(-depth*.009);
  vec3 shallow = mix(vec3(.008,.156,.29),vec3(.014,.695,.82),pow(above,1.25));
  vec3 blue = mix(vec3(.008,.035,.108),vec3(.016,.32,.59),above);
  vec3 tone = mix(blue,shallow,exp(-depth*.032));
  tone = mix(tone, tone*vec3(1.65,1.06,.68),uZone.z*.88);
  tone = mix(tone, vec3(.24,.64,.76)*(.29+above*.65),uZone.x*.63);
  tone = mix(tone, vec3(.13,.18,.25)*(.58+above*.44),uZone.y*.74);
  float mu = max(dot(dir,uSun),0.);
  vec3 scatter = vec3(.14,.235,.245) * pow(mu,5.) + vec3(.62,.55,.32)*pow(mu,56.);
  vec3 gold = mix(vec3(1.),vec3(1.48,.87,.65),uSea.z);
  return vec3(.003,.01,.023) + (tone + scatter*exp(-depth*.024)) * gold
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
  vec2 drift = uEye.xz*.009 + vec2(t*.003,-t*.002);
  vec2 bands = texture(uAtlas,uv*vec2(.93,.059)+drift).rg;
  float fine = texture(uAtlas,uv*vec2(2.27,.11)-drift*.65).g;
  float streak = smoothstep(.38,.83,bands.x*.64+bands.y*.18+fine*.18);
  float around = .14 + .86*pow(max(dot(dir,uSun),0.),2.);
  float fade = (1.-exp(-d*.13))*smoothstep(-.85,.32,dir.y);
  return vec3(.42,.92,1.) * (.26*streak+.035*fine) * k*around*fade;
}

vec3 lampHaze(vec3 dir, float d) {
  float beam = smoothstep(.81,.99,dot(dir,uForward));
  return vec3(.12,.17,.2)*beam*beam*uFrame.y*(1.-exp(-.08*d))*(.35+uSea.w);
}

vec3 grade(vec3 c) {
  c = max(c,vec3(0.));
  c = c * (1.09 + .08*c)/(1.+.19*c*c);
  return clamp(c,0.,1.);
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
in vec2 uv;
out vec4 pixel;

vec2 ripples(vec2 p) {
  vec2 drift = vec2(t*.014,-t*.011);
  vec2 flow = texture(uAtlas,p*.043+drift*.19).rg-.5;
  vec2 a = texture(uAtlas,p*vec2(.066,.128)+drift*.51+flow*.14).rg;
  vec2 b = texture(uAtlas,p.yx*vec2(.21,.094)-drift*.77+a*.095).rg;
  vec2 c = texture(uAtlas,p*vec2(.18,.57)+drift+b*.071).gr;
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
    float foam = smoothstep(.52,.96, dot(dir,normalize(uSun+vec3(w.x,-length(w),w.y))));
    float ripple = sat(.45+1.64*w.y-.31*w.x);
    vec3 reflectSea = mix(vec3(.006,.113,.228),vec3(.023,.69,.74),ripple);
    vec3 windowLight = mix(vec3(.31,.86,.98),vec3(1.13,1.17,1.14),.23+foam*.64);
    vec3 glint = vec3(1.,.982,.84)*(.82*pow(foam,6.)*smoothstep(.4,.89,ripple)
       + 1.75*pow(max(dot(dir,normalize(uSun+vec3(w.x,0.,w.y)*.47)),0.),410.));
    vec3 sea = mix(reflectSea,windowLight,snell) + glint;
    sea *= mix(vec3(1.),vec3(1.35,.81,.62),uSea.z)*(.06+.94*day);
    float clarity = exp(-surf*(.021+.012*uSea.w));
    col = mix(col,sea,clarity * smoothstep(.0,.17,dir.y));
  }
  col += shafts(dir,distanceToWater) + lampHaze(dir,distanceToWater);
  pixel = vec4(grade(col),1.);
}`
