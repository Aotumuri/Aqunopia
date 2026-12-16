import type { Light } from './lights.ts'
import { sub, unit, vec, type Vec } from '../core/math.ts'

// Keep the whole field aligned when any lobe can contribute. A margin
// covers trilinear filtering. Stay allocated a little longer on exit to
// prevent reallocating at each crossing of the visibility boundary.
export const pathLimit=1.132

export function withinRange(sources: Light[],eye: Vec,reach: number,retained: boolean) {
  const bound=pathLimit*reach+(retained?18:6)
  return sources.some(({p,reach:r})=>
    (p.x-eye.x)**2+(p.y-eye.y)**2+(p.z-eye.z)**2<=(bound+r)**2)
}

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
  for(const {p,reach,color,aim,halfAngle} of sources) {
    const axis=aim && unit(sub(aim,p))
    const spread=halfAngle && halfAngle>0 && halfAngle<Math.PI/2 ? Math.tan(halfAngle) : 0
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
            if(spread) {
              // The first cell resolves the aperture. A finite footprint
              // avoids losing the source when it crosses a cell corner.
              if(dot<-.76) continue
              const width=1.32+Math.max(0,dot)*spread
              const radial=(r*r*d2-dot*dot)/(width*width)
              if(radial>=1) continue
              energy*=Math.min(1,.76+dot)*(1-radial)**2*2.16
            } else {
              const cosine=Math.max(0,dot/Math.sqrt(r*r*d2+.36))
              energy*=.707+1.46*cosine**4
            }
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
