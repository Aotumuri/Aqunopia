import { vec, type Vec } from '../core/math.ts'
import type { Bed } from './ocean.ts'
import { waterColumn } from './kelp.ts'

// A horizontal section of the water around the eye. At an 8 m pitch
// the grid contains every knot of the 24 m offshore interpolation.
// World-aligned cells stay fixed even when periodic wave detail wraps.
export const columnPitch=8
const radius=12
export const columnWidth=2*radius+1

export class WaterMass {
  private readonly seed:number
  private readonly bed:Bed
  private previous=new Uint8Array(columnWidth**2)
  data=new Uint8Array(columnWidth**2)
  x=NaN
  z=NaN
  revision=0

  constructor(seed:number,bed:Bed) {
    this.seed=seed
    this.bed=bed
  }

  follow(eye:Vec) {
    const n=columnWidth
    const x=Math.round(eye.x/columnPitch)*columnPitch
    const z=Math.round(eye.z/columnPitch)*columnPitch
    if(this.x===x && this.z===z) return this
    const dx=(x-this.x)/columnPitch,dz=(z-this.z)/columnPitch
    const source=this.data,target=this.previous
    for(let j=0;j<n;j++) for(let i=0;i<n;i++) {
      const u=i+dx,v=j+dz
      if(u>=0 && u<n && v>=0 && v<n) {
        target[j*n+i]=source[v*n+u]
      } else {
        const p=vec(x+(i-radius)*columnPitch,0,z+(j-radius)*columnPitch)
        target[j*n+i]=Math.round(255*waterColumn(this.seed,p,this.bed))
      }
    }
    this.x=x
    this.z=z
    this.previous=source
    this.data=target
    this.revision++
    return this
  }
}
