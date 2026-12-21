import { finish } from './finish.ts'
import { reefstone } from './reefstone.ts'
import { looseFinish, loosePlacement } from './shells.ts'
import { bedHeight, ridges } from './bedforms.ts'
import { shoalLight } from './shoal.ts'
import { fanCurrent } from './gorgonian.ts'
import { sway, blade } from './grass.ts'
import { substrate } from './substrate.ts'
import { receiveShade } from './shade.ts'
import { volumeSampling } from './volume.ts'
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
${fanCurrent}
${ridges}
${bedHeight}
${loosePlacement}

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
#if defined(SCHOOL) || defined(OCCLUDER) || defined(REFLECTION)
    bool silver=mat>=5 && mat<=7 && (flex.y==6. || (flex.y>=11. && flex.y<=14.));
#else
    const bool silver=false;
#endif
    bool grazer=mat>=5 && mat<=7 && flex.y==8.;
    bool basslet=mat>=5 && mat<=7 && flex.y==10.;
    bool paddle=mat==8 && flex.y==9.;
    if(grazer) vUv.xy=point.xy;
    if(silver || grazer || basslet) {
      // Small-angle envelope of the seven linked axial rotations. Use
      // the live stroke and roll, including when a swimmer is slowing.
      float rollAngle=pose.w;
      float d=max(0.,.23-p.x);
      float phase=pose.z-.756-4.58*d*d;
      float turn=.112*sin(phase)+.674*pose.w;
      float slope=d*(-2.*turn+1.026*d*d*cos(phase));
      if(grazer && p.y>.29) {
        turn=.066*sin(.756*pose.z+4.98*p.x)+pose.w*.233;
        slope=-2.*d*turn;
      }
      if(silver && flex.y>=11.) {
        // Linearised yaw rotations retain the sweep at the caudal fork.
        // Give the paired fins their own stroke around the fixed shoulder.
        vUv.xy=point.xy;
        vec2 beat=vec2(sin(pose.z),cos(pose.z));
        float power=1.;
        if(flex.y>=12.) {
          float packedThrust=floor(pose.w+.5);
          rollAngle-=packedThrust;
          power=packedThrust/128.;
        }
        if(flex.y>=12. && mat==6 && abs(point.z)>.048 && point.y>-.128) {
          float ext=smoothstep(.018,.147,(flex.y==13. ? .281:.155)-p.x);
          float lift=1.-.56*smoothstep(.39,1.13,power);
          p.y-=ext*(.018+.074*beat.x*lift);
          p.z+=sign(point.z)*ext*(.034+.022*beat.y);
        }
        float shift=power*dot(info.yz,beat)+flex.x*rollAngle;
        if(flex.y>=12.) {
          // A curved chain also draws its tip towards the head.
          // Fit the second and third terms against the skinned fork.
          bool small=flex.y==13.;
          float square=shift*shift;
          p.x+=(small ? .64:.752)*square/max(.18,.203-point.x);
          shift*=1.-(small ? .68:1.061)*square;
        }
        p.z+=shift;
        slope=-2.4*shift/max(.15,d);
      } else p.z+=turn*d*d;
      n=normalize(vec3(n.x-n.z*slope,n.y,n.z+n.x*slope));
      vec2 roll=vec2(cos(rollAngle),sin(rollAngle));
      mat2 twist=mat2(roll,-roll.y,roll.x);
      p.yz=twist*p.yz;
      n.yz=twist*n.yz;
      if(silver && flex.y>=11.) {
        // The shared placement helper reflects the local Z axis.
        p.z=-p.z;
        n.z=-n.z;
      }
    } else if(mat>=5 && mat<=7) {
      float tail = max(0.,.31-p.x);
      float phase = flex.y==7. ? pose.z+6.6*p.x-1.36 : cycle + p.x*5.8;
      p.z += sin(phase)*tail*tail*.21;
      p.y += cos(phase*.5)*flex.x*.036;
      n.x -= .53*tail*n.z*cos(phase);
    } else if(mat==18) {
      float tail = max(0.,.23-p.x);
      p.y += sin(t*1.8+pose.z+p.x*5.15)*tail*tail*.26;
    } else if(paddle) {
      float s=sign(p.z);
      float span=smoothstep(.232,.89,flex.x);
      float beat=fract(pose.z*.15915494-.065*span);
      float coast=smoothstep(.467,.887,cos(.298*pose.z+.122));
      float drive=span*(.902-.733*coast)*(1.-.88*s*pose.w);
      float lift=.656-1.63*(smoothstep(.0,.257,beat)-smoothstep(.381,.932,beat));
      float forward=.251-.876*(smoothstep(.102,.36,beat)-smoothstep(.367,.826,beat));
      float sweep=s*drive*forward;
      p.xz-=vec2(.214,s*.167);
      vec2 turn=vec2(cos(sweep),sin(sweep));
      mat2 yaw=mat2(turn.x,-turn.y,turn.y,turn.x);
      p.xz=yaw*p.xz;
      n.xz=yaw*n.xz;
      p.y+=.032;
      float angle=-s*lift*drive;
      vec2 stroke=vec2(cos(angle),sin(angle));
      mat2 bend=mat2(stroke,-stroke.y,stroke.x);
      p.yz=bend*p.yz;
      n.yz=bend*n.yz;
      p+=vec3(.214,-.032,s*.167);
      vec2 roll=vec2(cos(pose.w),sin(pose.w));
      mat2 bank=mat2(roll,-roll.y,roll.x);
      p.yz=bank*p.yz;
      n.yz=bank*n.yz;
      vUv.z=1.;
    } else if(mat==8) {
      p.y += flex.x*sin(t*2.22+pose.z-abs(p.z)*3.15);
      n.z -= sign(p.z)*flex.x*.5*cos(t*2.22+pose.z-abs(p.z)*3.15);
    } else if(mat==9) {
      float pulse = .5+.5*sin(t*2.4+pose.z);
      p.xz *= 1.-.16*pulse;
      p.y *= 1.+.13*pulse;
      p.x += flex.x*sin(t*2.1+point.y*5.+pose.z);
    }
    if(mat==23) {
      vec3 warp=fanWarp(p*.8,center.xz+uEye.xz,t);
      p.z+=1.25*warp.x;
      n.xy-=n.z*warp.yz;
      vColor.yz*=vec2(1.+.28*sin(pose.z),1.+.31*cos(pose.z));
    }
    vec2 a = vec2(cos(pose.x),sin(pose.x));
    vec2 b = vec2(cos(pose.y),sin(pose.y));
    if(mat==32) {
      // Current sweeps the feeding heads together. Fix the stalk at its
      // contact and shear normals by the inverse transpose of the bend.
      mat2 spin=mat2(cos(pose.z),-sin(pose.z),sin(pose.z),cos(pose.z));
      p.xz=spin*p.xz;
      n.xz=spin*n.xz;
      float w=1.57*t+pose.z+.34*(uEye.x+center.x);
      vec2 drift=vec2(.12+.46*sin(w),.29*cos(w*.779+.157*pose.z));
      float y=max(0.,p.y);
      p.xz+=drift*y*y;
      n.y-=2.*y*dot(n.xz,drift);
      n=normalize(n);
    }
    if(mat==31) {
      // Turn the crust in its bedding plane and shear it onto the
      // actual triangle. Apply the inverse transpose to its normals.
      float angle=pose.z;
      mat2 spin=mat2(cos(angle),-sin(angle),sin(angle),cos(angle));
      p.xz=spin*p.xz;
      n.xz=spin*n.xz;
      p.y+=dot(p.xz,pose.xy);
      n.xz-=pose.xy*n.y;
      n=normalize(n);
      a=b=vec2(1.,0.);
    }
    // Turn a loose clast and its sediment lip together before pitching
    // the pair down the actual slope. Normal uses the inverse transpose.
    bool lag=mat>=24 && mat<=26;
    if(mat==0 || mat==26 || mat==30) vColor.b=0.;
    if(mat==26) {
      vMat=0;
      vUv.xy=vec2(0.,1.-smoothstep(.54,.97,cos(pose.y)));
    }
    bool clast=mat==29 || mat==30;
    if(mat==30) {
      vMat=0;
      vUv.xy=vec2(floor(pose.w/16384.)/63.5-1.,1.-smoothstep(.54,.97,cos(pose.y)));
      vColor.rg=mod(vec2(pose.w,floor(pose.w/128.)),128.)/127.;
    }
    if(mat==22 || clast || mat==0 || lag) {
      float angle=pose.z;
      float width=.816+.238*cos(angle*7.);
      float skew=.152*sin(angle*5.);
      // A narrower patch cannot support the same heap of loose sand.
      if(mat==26 || mat==30) { p.y*=width; n.y/=width; }
      if(mat==29) {
        float height=.803+.317*cos(angle*3.);
        p.y*=height;
        n.y/=height;
      }
      mat2 yaw=mat2(cos(angle),-sin(angle),sin(angle),cos(angle));
      p.xz=yaw*vec2(p.x+skew*p.z,p.z*width);
      n.xz=yaw*vec2(n.x,(n.z-skew*n.x)/width);
      n=normalize(n);
    }
    // Scroll colonies and their mineral seats share local X as the
    // axis of slope with the loaded three-dimensional model.
    if((mat==2 || mat==21 || mat==28 || mat==32) && pose.y!=0.) {
      p.yz=mat2(b.x,b.y,-b.y,b.x)*p.yz;
      n.yz=mat2(b.x,b.y,-b.y,b.x)*n.yz;
      b=vec2(1.,0.);
    }
    p = center.xyz + place(p*center.w,a,b);
    n = place(n,a,b);
    if(lag) seatFragment(p,vColor,center,pose,mat);
    else if(mat==29) vColor*=1.04+.484*sin(13.*pose.z);
    else if(!clast && !silver && !grazer && !basslet && !paddle) vColor *= pose.w;
    if(mat==20) {
      ${sway}
    } else if(mat==3 || mat==17) {
      float w = sin(t*.97+(center.x+uEye.x)*wave(.52)+(center.z+uEye.z)*wave(.6)+point.y*3.+pose.z*.14);
      float bend = center.w*flex.x;
      p.xz += vec2(.103+.087*w,.057*cos(t*.83+point.y*2.6+pose.z)) * bend;
      n.x += w*.18;
    }
  }
  p += modelMatrix[3].xyz;
  // Each fine vertex sits on the exact substrate diagonal. Only the
  // thin upper layer of loose grains can rise above the firm surface.
  if(!uInstanced && mat==0 && flex.x>.5) {
    float weight=reliefWeight(n.y,info.z,depth-p.y)*(1.-smoothstep(2.13,3.94,length(p)))
      *(1.-smoothstep(.35,.646,albedo.b));
    if(weight>0.) {
      p.y+=weight*grainHeight(p.xz+uEye.xz);
    }
  }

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
    // The projected solar disc grows with travel distance. Keep bright
    // folds narrow until either the disc or a screen pixel covers them.
    vec2 footprint=fwidth(ray)*float(textureSize(uFocus,0).x);
    float spot=clamp(log2(max(1.29,h*.285)),.34,3.32);
    float blur=max(spot,log2(max(1.,max(footprint.x,footprint.y))));
    float flux=projectedLight(ray,blur,h)*7.4074;
    float weight=smoothstep(.12,2.4,h)*exp(-.05*h);
    float fold=max(.0,flux-1.);
    float energy=.337*clamp(flux-1.,-.74,1.02)+.088*fold*fold/(1.+.122*fold*fold);
    return energy*weight*(1.-smoothstep(36.,51.,depth));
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
${volumeSampling}
${uniforms}
${optics}
${lighting}
in vec3 vPoint, vNormal, vColor, vHaze;
in vec3 vUv;
uniform sampler2D uCrown;
flat in int vMat;
out vec4 pixel;

${focusLight}

${substrate}
${reefstone}
${finish}
${looseFinish}

vec3 pigment(vec3 c, vec2 uv, int kind) {
  float y = cos(uv.x*6.2831853);
  float v = uv.y;
  vec3 ink = vec3(.025,.037,.081);
  if (kind==8) {
    float x=uv.x,h=uv.y;
    float fore=-.094-.009*cos(14.1*h)+.029*exp(-265.*(h-.316)*(h-.316));
    fore-=.104*exp(-292.*(h+.349)*(h+.349));
    float aft=fore-.109+.051*smoothstep(.071,.315,h)-.008*sin(14.*h);
    float face=.295+.103*h-.358*h*h;
    float d=min(max(x-fore,aft-x),max(x-face,.07+.013*sin(8.*h+.64)-x));
    vec3 ivory=vec3(.825,.823,.813);
    float yellow=(1.-smoothstep(-.014,.066,x+.073*h))*smoothstep(-.196,.012,h);
    c=mix(ivory,vec3(.955,.741,.154),max(yellow,1.-smoothstep(-.218,-.16,x)));
    c=mix(vec3(.086,.083,.152),c,smoothstep(-.007,.006,d));
    if(x>.347 && x<.421) c=vec3(.87,.43,.067);
    c=mix(c,ivory,smoothstep(.308,.381,h));
    c=mix(vec3(.038,.05,.084),c,.684+.124*clamp(4.*h,-1.,1.));
  }
  if (kind==3) {
    float edge = v-.701+.067*y-.086*y*y;
    vec3 chin=vec3(.86,.925,.891);
    c=mix(c,chin,smoothstep(-.112,-.022,edge)*(1.-smoothstep(-.179,.074,y)));
    c=mix(c,ink,smoothstep(-.009,.019,edge));
    c=mix(c,chin,smoothstep(.873,.948,v)*(1.-smoothstep(-.45,-.13,y)));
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
    return bottom(p,n,gloss)
      * (vMat==0 ? vec3(1.025,.964,.965) : vec3(1.));
  } else if(vMat==24 || vMat==25) {
    return looseMaterial(p,n,gloss);
  } else if(vMat==32) {
    gloss=.257;
    return c*(.84+.181*uv.y);
  } else if(vMat==31) {
    return wornShelf(p,n,gloss);
  } else if (vMat==29) {
    return concretion(p,n,gloss);
  } else if (vMat==22) {
    return grit(p,n,gloss);
  } else if (vMat==21) {
    return carbonate(p,n,gloss);
  } else if(vMat==27) {
    float folds=texture(uCrown,uv).r;
    float ridge=smoothstep(.227,.748,folds);
    float lip=1.-smoothstep(.057,.291,abs(folds-.637));
    vec4 grain=texture(uAtlas,uv*3.713);
    n=carved(p,n,.0204*folds+.0014*grain.g+.00076*grain.a);
    c*=.342+.651*ridge+.181*lip+.254*grain.g;
    gloss=.049;
    glow=.074;
  } else if(vMat==28) {
    vec3 w=n*n;
    w*=w;
    w/=max(dot(w,vec3(1.)),.001);
    vec4 grain=strata(p*cycles(3.37),w);
    vec3 pore=fract(p*51.+1.17*grain.rga)-.5;
    vec3 pits=vec3(length(pore.zy),length(pore.xz),length(pore.xy));
    float fine=1.-smoothstep(.008,.024,length(fwidth(p)));
    float cup=fine*dot(w,1.-smoothstep(vec3(.044),vec3(.336),pits));
    float wall=fine*dot(w,1.-smoothstep(vec3(.009),vec3(.112),abs(pits-.267)));
    n=carved(p,n,.00163*grain.g-.00223*cup+.00096*wall);
    vec4 wear=strata(p*cycles(.876),w);
    c*=(.721+.467*grain.g+.241*grain.a-.493*cup+.237*wall);
    c=mix(c,c.rrr*vec3(.798,.573,.544),.419*smoothstep(.328,.756,wear.r));
    float rim=1.-smoothstep(.005,.054,abs(uv.y-.5));
    c=mix(c,vec3(1.,.86,.742),.66*rim);
    glow=.113;
    gloss=.081;
  } else if (vMat==23) {
    gloss=.068;
  } else if (vMat==2 || vMat==4) {
    vec4 a = texture(uAtlas,q*cycles(1.77));
    float pore = length(fract(q*46.+a.rg*.82)-.5);
    float cover = 1.-smoothstep(.016,.099,fwidth(q.x)+fwidth(q.y));
    c *= (.86+.32*a.g+.14*a.a) * (1.-cover*(.26-.26*smoothstep(.05,.33,pore)));
    c += vec3(.13,.04,.028)*smoothstep(.5,.84,a.g)*cover;
    n = normalize(n+(a.rgb-.45)*.35);
    glow = vMat==2 ? .12 : .05;
    gloss = .12;
  } else if (vMat==20) {
    ${blade}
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
    if (vMat==9) glow = .067;
  } else if (vMat>=10 && vMat<=12) {
    return coating(n,gloss);
  } else if (vMat>=13) {
    vec4 a = texture(uAtlas,q*cycles(.091));
    vec4 b = texture(uAtlas,q*cycles(.64));
    float crust = smoothstep(.6,.83,a.r*.55+b.r*.32+a.g*.2);
    if(vMat==13) { glow = 1.; return c; }
    if(vMat==14) { glow = .3; gloss = .7; }
    else if (vMat==15) { c *= .61+.37*a.r+.33*b.a; }
    else { gloss = .16; c *= .9+.15*b.r; }
    c = mix(c,vec3(.117,.214,.18),crust*.8);
    n = normalize(n+(b.rga-.5)*(.046+crust*.63));
  }
  return c;
}

void main() {
  float d = length(vPoint);
  vec3 dir = vPoint/max(d,.001);
  vec3 p = vPoint + uEye;
  float h = max(0.,depth-vPoint.y);
  vec3 n = vNormal*inversesqrt(max(dot(vNormal,vNormal),.000001));
  // A smooth height field can look away at the edge of a lit crest
  // even though the actual triangle is front-facing.
  if(vMat!=0 && dot(n,dir)>0.) n = -n;
  float gloss = .018, glow = 0.;
  vec3 color = material(p,n,gloss,glow);
  float up = sat(.52+.48*n.y);
  float occlusion = shadeAt(vPoint,n);
  float shelter=blocked(vPoint,h);
  float diffuse = max(.0,dot(n,uSun)) * (1.-occlusion*.93)*(1.-.98*shelter);
  float caustics = h<84. && day>.12 ? caustic(p,h) : 0.;
  vec3 sunColor = mix(vec3(1.,1.,.89),vec3(1.19,.77,.53),uSea.z);
  vec3 falloff = exp(-vec3(.029,.017,.012)*h);
  vec3 ambient = mix(vec3(.16,.266,.31),vec3(.46,.71,.75),up);
  vec3 light = (ambient*(1.-vec3(.51,.352,.24)*shelter) + sunColor*diffuse*(.69+caustics*1.22)) * day * falloff;
  float dim = smoothstep(39.,198.,depth);
  if(uGridScale.x>0.) light+=sampleVolume(vPoint+n*1.9)*(.19+.23*up);
  if(uCount>0) light += radiance(vPoint,n,dir,gloss)*(.71+.83*dim);
  light += (vec3(.013,.034,.08)+dim*vec3(.044,.113,.134))*(.34+up);
  light += vec3(.058,.109,.171)*(1.-day)*(.38+up)*exp(-h*.044);
  light += (1.-.91*shelter)*vec3(.096,.165,.226)*uLunar.w*max(.0,dot(n,uLunar.xyz));
  light *= 1.-occlusion*(uShade==1?.34:.64);
  float beam = illumination(vPoint) * uFrame.y / (1.+.0096*d*d);
  if(beam>0.) beam*=inspectionShade(vPoint,n,uFlood.x);
  // Finite flood source. Preserve the relief of pale sediment and
  // avoid a discontinuity against neighboring physical receivers.
  vec3 source=normalize(uEmitter-vPoint);
  float coverage = .16+.82*max(0.,dot(source,n));
  vec3 flood=vec3(.926,.874,.781)*beam;
  light += flood*coverage;
  float edge = pow(sat(1.-abs(dot(dir,n))),3.);
  float glint = pow(max(dot(reflect(-uSun,n),-dir),0.),27.)*(1.-occlusion);
  if(vMat==5 || vMat==6 || vMat==18) light += vec3(.29,.24,.21)*day*exp(-.04*h);
  if(vMat==32) light+=day*falloff*vec3(.527,.344,.212)+vec3(.151,.102,.061)*beam;
  if(vMat==27) light+=day*falloff*vec3(.24,.213,.184);
  if(vMat==28) light+=day*falloff*vec3(.578,.348,.398);
  if(vMat==23) light+=day*falloff*vec3(.184,.163,.154);
  if(vMat==21) light+=day*falloff*vec3(.096,.097,.089);
  if(vMat==1) {
    // Diffuse return from the pale bed under overhangs.
    float shelf=(1.-smoothstep(.31,.52,uZone.x))*(1.-smoothstep(19.,39.,h));
    light+=shelf*day*falloff*vec3(.208,.177,.129)*(.524+.776*(1.-up));
  }
  if(vMat==20) {
    float transmitted=max(.0,dot(-n,uSun))*(1.-occlusion*.66);
    light+=vec3(.726,.918,.431)*day*falloff*(.244+.647*transmitted);
  } else if(vMat==2 || vMat==4 || vMat==3 || vMat==17) {
    float backscatter = max(.0,dot(dir,uSun));
    light += vec3(.44,.18,.097)*(.4+backscatter)*day*falloff;
  }
  if(vMat!=13 && vMat!=9 && vMat!=14)
    glow *= .02+.98*day*exp(-.02*h);
  vec3 col = color * mix(light,vec3(1.),glow)*min(vUv.z,1.1);
  if(vMat>=10 && vMat<=12) {
    vec3 reflection=reflect(dir,n);
    vec3 ambientReturn=seaHue(reflection)*(.189+.747*edge)*(1.-.66*shelter);
    vec3 directReturn=glint*(1.-.97*shelter)*day*falloff;
    col+=gloss*(directReturn+ambientReturn)*(1.-.71*occlusion);
    if(beam>0.) col+=flood*lampReturn(n,dir,source,gloss,color);
  } else col+=gloss*(glint*(1.-.97*shelter)+.27*edge)*(day*falloff+beam);
  col += glow*color*.24;
${shoalLight}
  float scatter = max(.32,1.-.61*glow);
  col = visibility(col,dir,d,dim,scatter,1.);
  col += vHaze;
  col += shafts(dir,d) + lampHaze(dir,d);
  pixel = vec4(grade(col,dir),daylightPath(d,vPoint.y));
}`
