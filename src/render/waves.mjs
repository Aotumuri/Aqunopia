import * as T from 'three'
import { backgroundVS } from './water.ts'

// One periodic spectrum in metres. Each integer pair is a horizontal
// wavevector on a 16 m square. Rates follow the deep-water dispersion
// relation. Longer waves carry the smaller cross swells.
const bands=[
  [1,-2,.058],[2,-1,.043],[3,1,.032],[-1,-4,.019],[4,-3,.025],
  [-2,5,.018],[6,-2,.011],[4,-7,.010],[7,5,.009],[8,6,.007],
  [3,11,.005],[-10,-5,.006],[12,-5,.0058],[10,-12,.0051],
  [-7,15,.004],[17,6,.0034],[21,-8,.0031],[12,-23,.002],
  [-17,22,.0021],[29,-13,.0018],[8,34,.0013],[37,16,.0014],
  [31,-29,.00093],[-27,33,.00081],[41,19,.00084],[14,41,.00091],
  [-47,-4,.00069],[46,-23,.00059],[36,38,.00071],[-6,-54,.00054],
]

const waveFS=`
precision highp float;
uniform vec4 uFrame;
in vec2 uv;
out vec4 pixel;
void main(){
  vec2 p=(uv*.5+.5)*6.283185307;
  vec3 f=vec3(0.);
  ${bands.map(([x,y,h],i)=>{
    const k=Math.hypot(x,y)*Math.PI/8
    const omega=Math.sqrt(9.81*k)
    return `{
      vec2 k=vec2(${x}.,${y}.);
      float a=dot(p,k)+${((i*2.51437+i*i*.3)%6.28).toFixed(5)}-uFrame.x*${omega.toFixed(6)};
      f+=${h}*vec3(k*.3926990817*cos(a),sin(a));
    }`
  }).join('\n')}
  pixel=vec4(.5+f.xy,.5+f.z*1.4,1.);
}
`

// Project a patch of the sunlit interface onto a representative depth
// plane. Overlapping, inverted triangles still carry positive flux.
const projectVS=`
precision highp float;
uniform sampler2D uWaves;
uniform vec3 uIncident, uSun;
in vec2 tile;
out vec2 vSource;
void main(){
  vSource=tile;
  vec3 wave=textureLod(uWaves,tile,0.).xyz-.5;
  vec3 normal=normalize(vec3(-wave.x,1.,-wave.y));
  vec3 ray=refract(-uIncident,normal,1./1.333);
  vec2 change=ray.xz/max(.24,-ray.y)+uSun.xz/uSun.y;
  vec2 point=tile+change*(5.7/16.)+wave.z*ray.xz*.04464;
  gl_Position=vec4(point*2.-1.,0.,1.);
}
`

const focusFS=`
precision highp float;
uniform float uResolution;
in vec2 vSource;
out vec4 pixel;
void main(){
  vec2 a=dFdx(vSource)*uResolution;
  vec2 b=dFdy(vSource)*uResolution;
  float focus=abs(a.x*b.y-a.y*b.x);
  pixel=vec4(min(.9,focus*.135),0.,0.,1.);
}
`

function image(size,mips,format=T.RGBAFormat) {
  return new T.WebGLRenderTarget(size,size,{
    format,depthBuffer:false,generateMipmaps:mips,minFilter:mips?T.LinearMipMapLinearFilter:T.LinearFilter,
    magFilter:T.LinearFilter,wrapS:T.RepeatWrapping,wrapT:T.RepeatWrapping,
  })
}

function grid(n) {
  const extra=Math.ceil(n*.16),width=n+2*extra+1
  const triangles=[],points=[]
  for(let j=0;j<width;j++) for(let i=0;i<width;i++){
    points.push((i-extra)/n,(j-extra)/n)
    if(i>0 && j>0) {
      const a=i+j*width
      triangles.push(a-1-width,a-width,a,a-1-width,a,a-1)
    }
  }
  const g=new T.BufferGeometry()
  g.setAttribute('tile',new T.Float32BufferAttribute(points,2))
  g.setIndex(triangles)
  return g
}

export class Waves {
  field=image(320,true)
  // Scalar irradiance can use a single channel, including the mip chain.
  focus=image(768,true,T.RedFormat)

  constructor(shader,u) {
    u.uWaves.value=this.field.texture
    u.uFocus.value=this.focus.texture
    const plain={depthWrite:false,depthTest:false}
    const full=new T.BufferGeometry()
    full.setDrawRange(0,3)
    this.plane=new T.Mesh(full,
      shader(backgroundVS,waveFS,u,plain))
    this.plane.frustumCulled=false
    // The apron brings the grid to 255 squared, still indexable with 16 bits.
    this.project=new T.Mesh(grid(192),shader(projectVS,focusFS,{...u,uResolution:{value:this.focus.width}},{
      ...plain,side:T.DoubleSide,forceSinglePass:true,transparent:true,blending:T.AdditiveBlending,
    }))
    this.project.frustumCulled=false
  }

  draw(r,camera,u,detailed) {
    // The same projected field drives the surface, shafts and seabed.
    const frame=Math.round(u.uFrame.value.x*(detailed?60:30))*(detailed?1:2)
    if(this.last===frame) return
    this.last=frame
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
