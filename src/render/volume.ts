import type { Light } from './lights.ts'
import { sub, unit, vec } from '../core/math.ts'

// Irradiance far from a small emitter varies much more slowly than a
// shadow or a reflection. Accumulate those broad lobes on a local lattice
// once. Keep the first and last samples empty to clamp outside the field.
export function lattice(sources: Light[]) {
  if(!sources.length) return
  const low=vec(Infinity,Infinity,Infinity),high=vec(-Infinity,-Infinity,-Infinity)
  for(const {p,reach} of sources) {
    for(const k of ['x','y','z'] as const) {
      low[k]=Math.min(low[k],p[k]-reach)
      high[k]=Math.max(high[k],p[k]+reach)
    }
  }
  const cell=Math.max(2.5,Math.max(high.x-low.x,high.y-low.y,high.z-low.z)/124)
  const size=(s:number)=>Math.ceil(s/cell)+3
  const width=size(high.x-low.x), height=size(high.y-low.y), depth=size(high.z-low.z)
  const origin=vec(low.x-1.5*cell,low.y-1.5*cell,low.z-1.5*cell)
  const data=new Uint8Array(width*height*depth*4)
  for(const {p,reach,color,aim} of sources) {
    const axis=aim && unit(sub(aim,p))
    const x=(p.x-low.x)/cell+1,y=(p.y-low.y)/cell+1,z=(p.z-low.z)/cell+1
    const r=reach/cell,inv=1/(r*r)
    for(let k=Math.ceil(z-r);k<=z+r;k++) {
      const zz=(k-z)**2
      for(let j=Math.ceil(y-r);j<=y+r;j++) {
        const yz=(j-y)**2+zz
        if(yz>=r*r) continue
        let index=((k*height+j)*width+Math.ceil(x-r))*4
        for(let i=Math.ceil(x-r);i<=x+r;i++,index+=4) {
          const d2=((i-x)**2+yz)*inv
          if(d2>=1) continue
          let energy=114*(1-d2)**2/(1+6.7*d2)
          if(axis) {
            const dot=(i-x)*axis.x+(j-y)*axis.y+(k-z)*axis.z
            const cosine=Math.max(0,dot/Math.sqrt(r*r*d2+.36))
            energy*=.707+1.46*cosine**4
          }
          for(let c=0;c<3;c++) data[index+c]=Math.min(255,data[index+c]+Math.round(color[c]*energy))
        }
      }
    }
  }
  return {origin,cell,data,width,height,depth}
}

export const volumeSampling=`
uniform highp sampler3D uGrid;
uniform vec3 uGridOrigin, uGridScale;
vec3 sampleVolume(vec3 p) {
  return texture(uGrid,(p-uGridOrigin)*uGridScale).rgb*2.237;
}
`
