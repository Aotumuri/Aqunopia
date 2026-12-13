import * as T from 'three'
import { current } from './fronds.mjs'

// Use the coarsest moving silhouettes, including the parts behind the
// main camera. The reflected view shares their transforms and the depth
// buffer of the banks. Do not request a second copy of the forest.
const vertexShader=`
varying vec3 reflectedPoint;
varying vec3 reflectedTint;
uniform vec3 uSun;
void main() {
  #include <begin_vertex>
  vec4 centre=instanceMatrix*vec4(transformed,1.);
  reflectedPoint=centre.xyz;
  vec3 n=normalize(mat3(instanceMatrix)*normal);
  float incidence=abs(dot(n,uSun));
  reflectedTint=color.rgb*vec3(.364,.241,.139)*(.29+.71*incidence);
  gl_Position=projectionMatrix*viewMatrix*centre;
}
`

const fragmentShader=`
uniform vec4 uSea,uZone;
varying vec3 reflectedPoint;
varying vec3 reflectedTint;
void main() {
  float level=uSea.x-reflectedPoint.y;
  if(level<0.) discard;
  float path=length(vec3(reflectedPoint.xz,level+uSea.x));
  vec3 beam=exp(-vec3(.133,.071,.092)*path);
  vec3 fog=vec3(.024,.104,.127);
  float coverage=smoothstep(.0,.114,uZone.w)*.945*(1.-smoothstep(8.,19.,path));
  // Filter radiance with coverage at silhouette edges.
  gl_FragColor=vec4(mix(fog,reflectedTint,beam)*coverage,coverage);
}
`

function material(u,solitary,blade) {
  const m=new T.ShaderMaterial({
    vertexShader,fragmentShader,vertexColors:true,side:T.DoubleSide,
    uniforms:{uSea:u.uSea,uSun:u.uSun,uZone:u.uZone},
  })
  m.onBeforeCompile=shader=>{
    current(shader,u,solitary,blade)
    // A shoot outside the reflected volume cannot bend into range.
    // Reject complete instances before evaluating the travelling wave.
    shader.vertexShader='uniform vec4 uSea;\n'+shader.vertexShader.replace('void main() {',`
      void main() {
        float height=length(instanceMatrix[1].xyz);
        vec3 base=instanceMatrix[3].xyz;
        vec2 gap=max(vec2(0.),vec2(length(base.xz)-.78*height-1.,
          2.*uSea.x-base.y-1.133*height));
        if(dot(gap,gap)>361.) {
          gl_Position=vec4(2.,2.,2.,1.);
          return;
        }
    `)
  }
  m.customProgramCacheKey=()=>'reflected-'+Number(solitary)+Number(blade)
  return m
}

export class ReflectedFronds {
  constructor(u) {
    this.materials=[0,1,2,3].map(k=>material(u,k>=2,!!(k%2)))
  }

  render(scene,library,draw) {
    const changed=[]
    try {
      for(const id of [72,82,92,302]) {
        const group=library.records.get(id)?.group
        if(!group?.count) continue
        for(const {obj} of group.parts) {
          if(obj.parent!==scene || !obj.castShadow || !obj.userData.casters) continue
          changed.push(obj,obj.material,obj.count,obj.layers.mask)
          obj.material=this.materials[(id===302?2:0)+(obj.geometry.attributes._hinge?1:0)]
          obj.layers.enable(2)
          obj.count=obj.userData.casters
        }
      }
      draw()
    } finally {
      for(let i=0;i<changed.length;i+=4) {
        const mesh=changed[i]
        mesh.material=changed[i+1]
        mesh.count=changed[i+2]
        mesh.layers.mask=changed[i+3]
      }
    }
  }

  dispose() {
    for(const m of this.materials) m.dispose()
  }
}
