import { table } from '../geometry/stems.ts'
import { cliff } from './outcrops.ts'
import { gap } from './envelope.ts'
import type { Vec } from '../core/math.ts'
import type { Bed } from './ocean.ts'
import type { Plant, PlantFilter } from './garden.ts'

type Rock={x:number,y:number,z:number,size:number,c:number,s:number,tall?:boolean}
type Seat={pose:{yaw:number,pitch:number},root:Vec}

// A vertical test sees the roof of a recess even when there is water
// below it. Only for a crown still crowded after the cheap bearing search,
// use the actual rock shells and the terminal tissue of the full skeleton.
export function atArch(seat:Seat,source:Plant,rocks:Rock[],bed:Bed,
  surface:Bed,pad:number,excluded?:PlantFilter) {
  const walls=rocks.filter(a=>a.tall!==undefined).map(({x,y,z,size,c,s,tall})=>
    cliff({x,y,z},size,Math.atan2(s,c),!!tall))
  const {root,pose}=seat
  const floor=walls.length===rocks.length?bed:surface
  const rest=source.fixed?[1]:[1.085,.915,1]
  const {size}=source

  function open(p:Vec,yaw:number,pitch:number) {
    const c=Math.cos(yaw),s=Math.sin(yaw),a=Math.cos(pitch),b=Math.sin(pitch)
    for(const growth of rest) {
      const k=.002*size*growth
      for(let i=0;i<table.length;i+=7) {
        if(table[i+6]>=0) continue
        const u=table[i+3],h=table[i+4],v=table[i+5]
        const across=h*b+v*a
        const x=p.x+(u*c+across*s)*k,z=p.z+(across*c-u*s)*k
        const y=p.y+(h*a-v*b)*k
        const margin=(8.-table[i+6])*.001*size*growth
        if(y-floor(x,z)<margin) return false
        for(const wall of walls) {
          const dx=x-wall.p.x,dy=y-wall.p.y,dz=z-wall.p.z
          if(gap(wall,dx,dy,dz,margin)<margin) return false
        }
      }
    }
    return true
  }

  const rise=Math.min(.185*pad+surface(root.x,root.z)-root.y,.081*size,-.52-size*1.11-root.y)
  const raised={...root,y:root.y+rise}
  for(const p of [root,raised]) {
    if(p===raised && (rise<=0 || excluded?.(raised))) break
    for(const scale of [1,1.23,.77]) {
      const pitch=Math.sign(pose.pitch)*Math.min(1.15,Math.abs(pose.pitch)*scale)
      for(const turn of [0,-.151,.151,-.308,.308,-.47,.47]) {
        const yaw=pose.yaw+turn
        if(open(p,yaw,pitch)) return {root:p,pose:{yaw,pitch}}
      }
    }
  }
  return seat
}
