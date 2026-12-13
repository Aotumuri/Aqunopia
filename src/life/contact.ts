import { add, dist2, dot, length, madd, scale, sub, type Vec } from '../core/math.ts'
import { sweep, type WaterSpace } from '../world/solids.ts'
import { articulation, skinPoint } from './articulation.ts'
import type { Animal } from './behavior.ts'
import { breathe } from './sleeper.ts'
import { intake } from './sail.ts'

// Allow the camera's near plane, a fraction of a swimming step and
// the small blend differences between the sampled and live poses.
const radius=.44

function close(a:Animal,p:Vec) {
  const extent=a.kind==='veil'?1.12:a.kind==='sleeper'?.61:0
  return extent>0 && dist2(a.p,p)<(extent*a.size+1.1)**2
}

function pose(a:Animal,time:number) {
  return a.kind==='sleeper'?articulation(a.velocity,breathe(a,time),'sleeper'):
    articulation(a.velocity,intake(a,time))
}

export function overlaps(a:Animal,p:Vec,time:number) {
  if(!close(a,p)) return false
  const body=pose(a,time)
  return skinPoint(body,p,a.p,a.size,radius).joint>=0
}

// Advance over the moving skin in short strides even at maximum speed.
// Remove inward drift only. Tangential travel and a deliberate retreat
// remain available. Any displacement must also respect the solid world.
function glide(space:WaterSpace,a:Animal,time:number,start:Vec,end:Vec,velocity:Vec) {
  const body=pose(a,time)
  const movement=sub(end,start)
  const n=Math.max(1,Math.ceil(length(movement)/.19))
  const delta=scale(movement,1/n)
  let position=start,contact=false
  for(let i=0;i<=n;i++){
    if(i) position=contact?sweep(space,position,delta):i===n?end:add(position,delta)
    for(let j=0;j<6;j++){
      const hit=skinPoint(body,position,a.p,a.size,radius)
      if(hit.joint<0) break
      contact=true
      const next=sweep(space,position,scale(hit.normal,radius-hit.distance+.0001))
      velocity=madd(velocity,hit.normal,-Math.min(0,dot(velocity,hit.normal)))
      if(dist2(position,next)<1e-10) break
      position=next
    }
  }
  if(contact) return {position,velocity}
}

export function skim(space:WaterSpace,animals:readonly Animal[],time:number,
  start:Vec,end:Vec,velocity:Vec) {
  let result
  for(const a of animals) {
    if(!close(a,end)) continue
    const hit=glide(space,a,time,start,end,velocity)
    if(!hit) continue
    result=hit
    end=hit.position
    velocity=hit.velocity
  }
  return result
}
