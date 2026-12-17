import * as T from 'three'
import { waterIndex } from './interface.ts'
import { upper,lower } from './projection.ts'
import { backgroundVS } from './water.ts'
import { swell, ripple, phaseCount, wavePhases } from './spectrum.ts'

// Carry the short-wave slope in the unused fourth channel. The
// receiving shader also samples it along an oblique transect.
const waveFS=`
precision highp float;
uniform float uWavePhase[${phaseCount}];
in vec2 uv;
out vec4 pixel;
void main(){
  vec2 p=(uv*.5+.5)*6.283185307;
  vec3 f=vec3(0.);
  ${swell.map(({x,y,height},i)=>`{
      vec2 k=vec2(${x}.,${y}.);
      float a=dot(p,k)+uWavePhase[${i}];
      f+=${height}*vec3(k*.3926990817*cos(a),sin(a));
    }`).join('\n')}
  float chop=.5;
  ${ripple.map(({x,y,height},i)=>
    `chop+=${height.toFixed(6)}*cos(dot(p,vec2(${x}.,${y}.))+uWavePhase[${i+swell.length}]);`).join('\n  ')}
  pixel=vec4(.5+f.xy,.5+f.z*1.4,chop);
}
`

// Each triangle transports its share of incident light. Reconstruct
// the other corners in the vertex stage and evaluate its projected
// area before clipping. Keep the absolute area along an inverted fold.
// A deeper receiver can collect rays from farther outside the tile.
// Give it a wider border with the same number of submitted triangles.
const across=200,top=144,bottom=120
const projectVS=`
precision highp float;
const int cells=${across};
uniform highp sampler2D uWaves;
uniform vec3 uIncident,uSun;
flat out vec2 vPower;

vec2 project(vec2 uv,float h,float level) {
  vec3 wave=textureLod(uWaves,uv,level).xyz-.5;
  // Swell dominates at the deeper plane. A small part of the
  // short-wave slope breaks up otherwise continuous arcs.
  if(level>0.) wave=mix(wave,textureLod(uWaves,uv,.89).xyz-.5,.165);
  vec3 normal=normalize(vec3(-wave.x,1.,-wave.y));
  vec3 ray=refract(-uIncident,normal,1./${waterIndex});
  vec2 slope=ray.xz/max(.24,-ray.y);
  // Horizontal offset from the ray through a perfectly flat sea.
  return uv+((slope+uSun.xz/uSun.y)*h+wave.z*slope/1.4)/16.;
}

void main(){
  bool shallow=gl_InstanceID==0;
  float h=shallow?${upper}:${lower};
  float level=shallow?0.:3.97;
  int cell=gl_VertexID/6;
  float n=shallow?${top}.:${bottom}.;
  vec2 a=vec2(cell%cells,cell/cells)-.5*(float(cells)-n);
  vec2 b=a+(gl_VertexID%6<3?vec2(1.,0.):vec2(0.,1.));
  vec2 c=a+1.;
  a=project(a/n,h,level);
  b=project(b/n,h,level);
  c=project(c/n,h,level);
  vec2 u=(b-a)*n,v=(c-a)*n;
  float area=abs(u.x*v.y-u.y*v.x);
  vPower=(shallow?vec2(1.,0.):vec2(0.,1.))*(.135/max(.15,area));
  int vertex=gl_VertexID%3;
  vec2 p=vertex==0?a:vertex==1?b:c;
  gl_Position=vec4(p*2.-1.,0.,1.);
}
`

const focusFS=`
precision highp float;
flat in vec2 vPower;
out vec4 pixel;
void main(){
  pixel=vec4(vPower,0.,1.);
}
`

function image(size,mips,format=T.RGBAFormat) {
  return new T.WebGLRenderTarget(size,size,{
    format,depthBuffer:false,generateMipmaps:mips,minFilter:mips?T.LinearMipMapLinearFilter:T.LinearFilter,
    magFilter:T.LinearFilter,wrapS:T.RepeatWrapping,wrapT:T.RepeatWrapping,
  })
}

function grid() {
  const g=new T.InstancedBufferGeometry()
  g.instanceCount=2
  g.setDrawRange(0,across*across*6)
  return g
}

export class Waves {
  phases=new Float32Array(phaseCount)
  field=image(320,true)
  // Independent irradiance in R and G, including the mip chain.
  focus=image(768,true,T.RGFormat)

  constructor(shader,u) {
    u.uWaves.value=this.field.texture
    u.uFocus.value=this.focus.texture
    const plain={depthWrite:false,depthTest:false}
    const full=new T.BufferGeometry()
    full.setDrawRange(0,3)
    this.plane=new T.Mesh(full,
      shader(backgroundVS,waveFS,{uWavePhase:{value:this.phases}},plain))
    this.plane.frustumCulled=false
    this.project=new T.Mesh(grid(),shader(projectVS,focusFS,u,{
      ...plain,side:T.DoubleSide,forceSinglePass:true,transparent:true,blending:T.AdditiveBlending,
    }))
    this.project.frustumCulled=false
  }

  draw(r,camera,u,detailed) {
    // The same projected field drives the surface, shafts and seabed.
    const frame=Math.round(u.uFrame.value.x*(detailed?60:30))*(detailed?1:2)
    if(this.last===frame) return
    this.last=frame
    wavePhases(this.phases,u.uFrame.value.x)
    r.setRenderTarget(this.field)
    r.render(this.plane,camera)
    r.setRenderTarget(this.focus)
    const clear=r.getClearColor(new T.Color())
    r.setClearColor(0x000000)
    r.clear()
    r.setClearColor(clear)
    r.render(this.project,camera)
  }
  dispose() {
    for(const obj of [this.plane,this.project]) {
      obj.geometry.dispose()
      obj.material.dispose()
    }
    this.field.dispose()
    this.focus.dispose()
  }
}
