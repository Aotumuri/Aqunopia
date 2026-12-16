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

// Outside this radius even the brightest channel rounds to zero.
// Solve (1-d²)² / (1+6.7 d²) = 0.5 / peak for d² in [0,1].
function activeRadius(r:number,peak:number) {
  if(peak<.5) return 0
  const t=.5/peak
  const span=1+3.35*t-Math.sqrt(t*(7.7+3.35**2*t))
  return r*Math.sqrt(Math.max(0,span))+.00001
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
    const ax=axis?.x??0,ay=axis?.y??0,az=axis?.z??0
    const spread=halfAngle && halfAngle>0 && halfAngle<Math.PI/2 ? Math.tan(halfAngle) : 0
    const x=(p.x-low.x)/cell+1,y=(p.y-low.y)/cell+1,z=(p.z-low.z)/cell+1
    const r=reach/cell,inv=1/(r*r)
    const red=color[0],green=color[1],blue=color[2]
    // Wide gain .707 + 1.46 also bounds the aperture peak of 2.16.
    const limit=activeRadius(r,114*Math.max(red,green,blue)*(axis?2.167:1))
    for(let k=Math.ceil(z-limit);k<=z+limit;k++) {
      const zz=(k-z)**2
      for(let j=Math.ceil(y-limit);j<=y+limit;j++) {
        const yz=(j-y)**2+zz
        if(yz>=limit*limit) continue
        const span=Math.sqrt(limit*limit-yz)
        let index=((k*height+j)*width+Math.ceil(x-span))*4
        for(let i=Math.ceil(x-span);i<=x+span;i++,index+=4) {
          const d2=((i-x)**2+yz)*inv
          if(d2>=1) continue
          let energy=114*(1-d2)**2/(1+6.7*d2)
          if(axis) {
            const dot=(i-x)*ax+(j-y)*ay+(k-z)*az
            if(spread) {
              // The first cell resolves the aperture. A finite footprint
              // avoids losing the source when it crosses a cell corner.
              if(dot<-.76) continue
              const width=1.32+Math.max(0,dot)*spread
              const radial=(r*r*d2-dot*dot)/(width*width)
              if(radial>=1) continue
              energy*=Math.min(1,.76+dot)*(1-radial)**2*2.16
            } else {
              const square=dot<0 ? 0 : dot*dot/(r*r*d2+.36)
              energy*=.707+1.46*square*square
            }
          }
          // Round each nonnegative contribution before accumulating.
          data[index]=Math.min(255,data[index]+Math.floor(.5+red*energy))
          data[index+1]=Math.min(255,data[index+1]+Math.floor(.5+green*energy))
          data[index+2]=Math.min(255,data[index+2]+Math.floor(.5+blue*energy))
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
