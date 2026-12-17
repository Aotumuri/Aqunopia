import { cell, noise, random } from '../core/random.ts'
import { smooth, TAU, vec, type Vec } from '../core/math.ts'
import { STRIDE } from '../geometry/mesh.ts'
import type { Instance } from '../render/batches.ts'
import type { Terrain } from './terrain.ts'
import { STEP } from './ground.ts'

// Use the original face to sit on a slope, the interpolated normal
// and exposure to share the displacement field with its neighbours.
export function seat(base:Pick<Terrain,'vertices'>,x:number,z:number,span:number) {
  const n=span/STEP,side=n+1
  const a=Math.floor(x/STEP),b=Math.floor(z/STEP)
  const u=x/STEP-a,v=z/STEP-b
  const start=(a+b*side)*STRIDE,end=start+(side+1)*STRIDE
  const mid=start+(u>=v?1:side)*STRIDE
  const data=base.vertices
  const wx=1-Math.max(u,v),wy=Math.abs(u-v),wz=Math.min(u,v)
  const sample=(i:number)=>wx*data[start+i]+wy*data[mid+i]+wz*data[end+i]
  const l=(data[mid+1]-data[start+1])/STEP,r=(data[end+1]-data[mid+1])/STEP
  const dx=u>=v?l:r,dz=u>=v?r:l
  const pitch=Math.atan(Math.hypot(dx,dz)),yaw=Math.atan2(-dz,dx)
  const rake=smooth(.736,.971,sample(4))*(1.-smooth(.38,.89,sample(11)))
  return {y:sample(1),pitch,yaw,dx,dz,rake,bank:sample(8)}
}

// Uneven banks of valves and abraded carbonate. Every fragment has a
// stable base. The order of neighbouring tile visits never affects it.
export function lag(seed:number,base:Terrain,i:number,j:number,span:number,excluded?:(p:Vec)=>boolean) {
  const rng=random(cell(seed,i,j,913))
  const items:Instance[]=[]
  // Even the largest pair excludes less than 10 cm. Probe adjacent
  // strips, leaving the original order of accepted items untouched.
  const bins=Array.from({length:Math.ceil(10*span)+2},()=>[] as Instance[])
  function blocked(p:Vec,size:number,bin:number) {
    for(let k=bin-1;k<=bin+1;k++) for(const b of bins[k]) {
      if((p.x-b.p.x)**2+(p.z-b.p.z)**2<(.386*(size+b.size))**2) return true
    }
    return false
  }
  const ox=i*span,oz=j*span
  for(let cluster=0;cluster<42;cluster++){
    const x=span*rng(),z=span*rng()
    const wash=noise(seed+349,x+ox,z+oz,2.28)
    const orientation=TAU*rng()
    const length=.064+.372*rng(),angle=orientation+1.071
    const count=Math.floor(1+(.67+.63*wash)*rng()**1.27*14)
    for(let k=0;k<count;k++){
      const d=length*(rng()-.5)*2,w=length*(rng()-.5)*.94
      const u=x+d*Math.cos(orientation)+w*Math.cos(angle)
      const v=z+d*Math.sin(orientation)+w*Math.sin(angle)
      const phase=rng()*TAU,t=rng(),r=rng()
      if(u<0 || u>=span || v<0 || v>=span) continue
      const {y,pitch,yaw,rake,bank}=seat(base,u,v,span)
      // Exclude hard crust after the draws for this fragment. Loose sand
      // does not form a raised ring around a shell on these banks.
      if(y>-.57 || y< -36 || pitch>.782 || bank>.349) continue
      const p=vec(ox+u,y,oz+v)
      const model=t<.22?'valve':t<.39?'nacre':t<.627?'stem':'worn'
      const size=(.016+.077*r**2)*(.839+.31*(1.-Math.abs(d/length)))
      const bin=1+Math.floor(u*10)
      if(excluded?.(p) || blocked(p,size,bin)) continue
      const item={model,p,size,phase,yaw,pitch,tone:rake,castShadow:false}
      bins[bin].push(item)
      items.push(item)
    }
  }
  return items
}
