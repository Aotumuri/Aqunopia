import * as T from 'three'
import { scrolls } from '../geometry/scrolls.ts'
import { STRIDE,Mat } from '../geometry/mesh.ts'
import { livingRim } from './rim.mjs'
import { clamp } from '../core/math.ts'

// Reuse the same surveyed margins beyond the streaming distance. Until
// decoded pigments are ready, estimate exposure from elevation, outward
// slope and distance to the shaded centre of the overhanging shelf.
export function plate(base,level) {
  const build=base===40?scrolls.roseScroll:scrolls.rosePlate
  const {vertices:v,indices}=build(level)
  const count=v.length/STRIDE
  const pos=new Float32Array(count*3),normal=new Float32Array(count*3)
  const color=new Uint8Array(count*4),uv=level?null:new Float32Array(count*2)
  for(let i=0;i<count;i++) {
    const a=i*STRIDE,j=i*3
    const x=v[a],y=v[a+1],z=v[a+2]
    for(let k=0;k<3;k++) {
      pos[j+k]=v[a+k]/.986
      normal[j+k]=v[a+3+k]
    }
    const radius=Math.sqrt(x*x+z*z)
    const sheet=v[a+9]===Mat.whorl
    const upper=clamp(.42+.58*v[a+4])
    const facing=clamp(.51+.48*(x*v[a+3]+z*v[a+5])/(radius+.016))
    const shade=.834+.166*Math.sin(179*x+103*z+2.61*Math.cos(63*y))
    const light=clamp(.046+1.08*y+1.273*radius+.256*upper+.144*facing)*shade
    const at=v[a+11],span=Math.sin(Math.PI*at)
    const root=clamp((radius-.068)*5.187)
    const lip=sheet?Math.exp(-1118*(span-1)**2)*root*clamp(light*1.48):0
    if(uv) {
      uv[i*2]=v[a+10]*16
      uv[i*2+1]=sheet?(at<=.5?.059+.559*span:.618+.208*(1-span)+.148*Math.tanh(9*(at-.5))):.853
    }
    const hue=.5+.5*Math.sin(19*x+23*z+2.3*Math.sin(y*41))
    const growth=sheet && at<=.5?1:.28
    const k=255*(.062+1.033*light**1.63)*(.946+.065*hue)
    color[i*4]=k*(.154+.214*growth+.119*hue+.348*lip)
    color[i*4+1]=k*(.108+.118*hue+.345*lip)
    color[i*4+2]=k*(.079+.063*hue+.294*lip)
    color[i*4+3]=255
  }
  const geo=new T.BufferGeometry()
  geo.setAttribute('position',new T.BufferAttribute(pos,3))
  geo.setAttribute('normal',new T.BufferAttribute(normal,3))
  geo.setAttribute('color',new T.BufferAttribute(color,4,true))
  geo.setIndex(new T.BufferAttribute(new Uint16Array(indices),1))
  if(uv) geo.setAttribute('uv',new T.BufferAttribute(uv,2))
  const mat=new T.MeshStandardMaterial({...(uv && livingRim()),vertexColors:true,roughness:.671,metalness:0})
  if(level) mat.color.setRGB(.687,.642,.618)
  mat.name='m02'
  return new T.Mesh(geo,mat)
}
