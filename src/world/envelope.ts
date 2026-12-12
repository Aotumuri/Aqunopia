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
  planes:Float32Array
  size:number
}

export function envelope(p:Vec,shape:ReturnType<typeof profile>,size:number,yaw:number):Envelope {
  const {planes,r}=shape
  return {form:'hull',p,r:vec(size*r.x,size*r.y,size*r.z),c:Math.cos(yaw),s:Math.sin(yaw),planes,size}
}

// A conservative signed clearance. Outside a corner the nearest plane
// underestimates the distance to the edge, keeping swept probes outside.
export function gap(shape:Envelope,dx:number,y:number,dz:number) {
  const {planes,c,s,r,size}=shape
  const x=dx*c-dz*s,z=dx*s+dz*c
  let d=Math.max(Math.abs(y)-r.y,Math.abs(x)-r.x,Math.abs(z)-r.z)
  if(d>=2) return d
  for(let i=0;i<planes.length;i+=4) {
    const distance=x*planes[i]+y*planes[i+1]+z*planes[i+2]-size*planes[i+3]
    if(distance>d) d=distance
  }
  return d
}
