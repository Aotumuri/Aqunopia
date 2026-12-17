import * as T from 'three'
import { STRIDE } from '../geometry/mesh.ts'
import { reefs } from '../geometry/reef.ts'

// Both the distant batch and these temporary physical materials sample
// the same polar atlas. It is owned by the stage, never by a shoot.
const models={
  50:[reefs.lobe,.231,.211,.086],
  4210:[reefs.fluted,.183,.142,.075],
  4220:[reefs.veined,.177,.231,.093],
  4230:[reefs.furrow,.216,.151,.067],
}

export function mantle(base,level) {
  const [build,r,g,b]=models[base]
  const {vertices:v,indices}=build(level)
  const count=v.length/STRIDE
  const pos=new Float32Array(count*3),normal=new Float32Array(count*3),uv=new Float32Array(count*2)
  for(let i=0;i<count;i++) {
    const j=i*STRIDE
    pos.set(v.subarray(j,j+3),i*3)
    normal.set(v.subarray(j+3,j+6),i*3)
    uv.set(v.subarray(j+10,j+12),i*2)
  }
  const geo=new T.BufferGeometry()
  geo.setAttribute('position',new T.BufferAttribute(pos,3))
  geo.setAttribute('normal',new T.BufferAttribute(normal,3))
  geo.setAttribute('uv',new T.BufferAttribute(uv,2))
  geo.setIndex(new T.BufferAttribute(new Uint16Array(indices),1))
  const material=new T.MeshStandardMaterial({roughness:.649})
  material.color.setRGB(r,g,b)
  material.name='m85'
  material.defines={USE_UV:1}
  return new T.Mesh(geo,material)
}

const living=`
vec2 polar=fract(vUv*2.)-.5;
float strip=texture(uCrown,vUv).r;
float raised=smoothstep(.033,.967,strip);
float exposed=smoothstep(.369,.433,length(polar));
// Encode the four different valley pigments in atlas order.
vec3 ratios=vUv.y<.5 ? (vUv.x<.5?vec3(.249,.253,.231):vec3(.163,.575,.877))
                     : (vUv.x<.5?vec3(.224,.268,.336):vec3(.249,.62,.75));
vec4 grain=texture(uAtlas,vUv*5.611);
vec3 flesh=mix(ratios,vec3(1.02),raised);
vec3 bare=vec3(.371,.423,.664);
float light=.634+.31*grain.r+.239*grain.g+.191*grain.a;
diffuseColor.rgb*=mix(flesh,bare,exposed)*light;
`

const indent=`
#include <normal_fragment_maps>
vec3 east=normalize(dFdx(-vViewPosition));
vec3 north=cross(normal,east);
float lift=(.001383*strip+.000284*grain.a+.00034*grain.g)*(1.-.62*exposed);
vec2 bump=vec2(dFdx(lift),dFdy(lift))/max(vec2(.00016),vec2(length(dFdx(vUv)),length(dFdy(vUv))));
normal=normalize(normal-bump.x*east-bump.y*north);
`

export function preview(shader) {
  shader.fragmentShader='uniform sampler2D uCrown;\n'+shader.fragmentShader
    .replace('#include <map_fragment>',living)
    .replace('#include <normal_fragment_maps>',indent)
}
