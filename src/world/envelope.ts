import { clearance } from './canopy.ts'
import { vec, type Vec } from '../core/math.ts'

// Shared unit normals in local model space. The first six distances bound
// the acceleration structure. Extra oblique planes hug overhanging shelves.
export const axes=[
  vec(1,0,0),vec(-1,0,0),vec(0,1,0),vec(0,-1,0),vec(0,0,1),vec(0,0,-1),
  ...Array.from({length:42},(_,i)=>{
    const y=(i+.5)/21-1, a=i*2.399963229728653, r=Math.sqrt(1-y*y)
    return vec(r*Math.sin(a),y,r*Math.cos(a))
  }),
]

export function profile(mm:number[]) {
  if(mm.length!==axes.length) throw new Error('Incompatible shape')
  const planes=new Float32Array(axes.length*4)
  axes.forEach(({x,y,z},i)=>planes.set([x,y,z,mm[i]/1000],i*4))
  const r=vec(...[0,2,4].map(i=>Math.max(mm[i],mm[i+1])/1000))
  return {planes,r}
}

export interface Envelope {
  form:'hull'
  p:Vec
  c:number
  s:number
  r:Vec
  pitchCos:number
  pitchSin:number
  field?:Float32Array
  surface?:(x:number,y:number,z:number,size:number,gap:number,limit:number)=>number
  planes:Float32Array
  size:number
}

export function envelope(p:Vec,shape:ReturnType<typeof profile>,size:number,yaw:number,pitch=0,field?:Float32Array):Envelope {
  const {r}=shape
  const half=vec(size*r.x,size*r.y,size*r.z)
  const pitchCos=Math.cos(pitch),pitchSin=Math.sin(pitch)
  if(pitch) {
    half.y=size*(Math.abs(pitchCos)*r.y+Math.abs(pitchSin)*r.z)
    half.z=size*(Math.abs(pitchSin)*r.y+Math.abs(pitchCos)*r.z)
  }
  return {form:'hull',p,r:half,c:Math.cos(yaw),s:Math.sin(yaw),
    pitchCos,pitchSin,planes:shape.planes,size,field}
}

// A conservative signed clearance. Outside a corner the nearest plane
// underestimates the distance to the edge, keeping swept probes outside.
export function gap(shape:Envelope,dx:number,y:number,dz:number,limit=2) {
  const {planes,c,s,r,size}=shape
  const x=dx*c-dz*s,across=dx*s+dz*c
  let d=Math.max(Math.abs(y)-r.y,Math.abs(x)-r.x,Math.abs(across)-r.z)
  // No support plane can reduce the current lower bound. A closer
  // object may already have tightened the useful search interval.
  if(d>=limit) return d
  // Transform one nearby probe instead of copying all 48 planes to
  // every tilted object. The bin bounds already include this rotation.
  const z=across*shape.pitchCos-y*shape.pitchSin
  y=y*shape.pitchCos+across*shape.pitchSin
  for(let i=0;i<planes.length;i+=4) {
    const distance=x*planes[i]+y*planes[i+1]+z*planes[i+2]-size*planes[i+3]
    if(distance>d) d=distance
  }
  if(shape.surface && d<limit && size>0) return shape.surface(x,y,z,size,d,limit)
  if(shape.field && d<limit && size>0) return clearance(shape.field,x,y,z,size,d)
  return d
}
