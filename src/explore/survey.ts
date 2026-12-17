import { add, cross, dist2, dot, look, madd, scale, sub, unit, vec, type Vec } from '../core/math.ts'
import { SIGHT_RANGE } from '../world/ocean.ts'
import { recessed, type Support } from '../world/limestone.ts'
import { unobstructed, type WaterSpace } from '../world/solids.ts'
import type { Pose, Reading } from '../state/session.ts'

export type Subject = { p: Vec, subject: string, size: number, aim?:Vec, support?:Support, normal?:Vec }

// JSON represents both signed zeroes as 0. Match the portable value
// before deduplication and enrollment in a visited cell.
const tenth=(x:number)=>Math.round(x*10)/10+0

const key = (x:number,y:number,z:number,kind:number) =>
  [Math.floor(x/2),Math.floor(y/2),Math.floor(z/2),kind].join('/')

export class Survey {
  known = new Set<string>()
  visits = new Set<string>()
  samples: Reading[]
  last = -Infinity
  count = 0

  constructor(samples: Reading[]) {
    this.samples = samples
    for(const sample of samples) {
      this.known.add(key(...sample))
      if (sample[3]===0) this.visits.add(this.voxel(vec(sample[0],sample[1],sample[2])))
    }
  }

  private voxel(p: Vec) {
    return Math.floor(p.x/24)+','+Math.floor(p.y/24)+','+Math.floor(p.z/24)
  }

  visited(p: Vec) { return this.visits.has(this.voxel(p)) }

  mark(p: Vec,kind: number) {
    // Deduplicate and register visits at the precision that survives a save.
    const x=tenth(p.x), y=tenth(p.y), z=tenth(p.z)
    const k = key(x,y,z,kind)
    if(this.known.has(k)) return
    this.known.add(k)
    if(!kind) this.visits.add(this.voxel(vec(x,y,z)))
    this.samples.push([x,y,z,kind])
  }

  // Only the first observed surface along an in-view ray goes on the chart.
  update(pose: Pose,time: number,space: WaterSpace,sx: number,sy: number) {
    if (time-this.last<.68) return
    this.last = time
    const {p,yaw,pitch} = pose
    this.mark(p,0)
    const ahead = look(yaw,pitch), right = look(yaw+Math.PI*.5), up = cross(right,ahead)
    for(let i=0;i<16;i++) {
      const phase = this.count++
      const u = ((phase*.754877666)%1-.5)*1.82*sx
      const v = ((phase*.569840291)%1-.5)*1.82*sy
      const ray = unit(add(ahead,add(scale(up,v),scale(right,u))))
      const hit = firstSurface(p,ray,space,pose.lamp ? 29 : 22)
      if(hit) this.mark(hit.p,hit.kind)
    }
  }
}

export function firstSurface(start: Vec,ray: Vec,space: WaterSpace,reach: number) {
  let d = .21
  while (d<reach) {
    const p = madd(start,ray,d)
    if(p.y>=space.surface) return
    const h = p.y-space.floor(p.x,p.z)
    if(h<=.09) return {p,kind:1}
    const gap = space.obstacles.clearance(p)
    if(gap<.1) return {p,kind:2}
    d += Math.min(.63,Math.max(.068,gap*.81),Math.max(.075,h*.47))
  }
}

export function viewSubject(pose: Pose,candidates: Iterable<Subject>,space: WaterSpace) {
  const axis = look(pose.yaw,pose.pitch)
  let best = Infinity, found: Subject | undefined
  for(const item of candidates) {
    const target=item.aim??item.p
    const d2 = dist2(target,pose.p)
    if (d2>Math.min(SIGHT_RANGE,12+item.size*18)**2 || d2<.04) continue
    // The near side of a large sample may lie entirely behind the
    // substrate. Test the visible side before shortening the ray.
    const to = sub(target,pose.p)
    if(item.normal && dot(to,item.normal)>=0) continue
    const aim = dot(axis,unit(to))
    const score = 1-aim+.000034*d2
    if(aim < .979 - Math.min(.07,item.size*item.size/d2*.33) || score>=best) continue
    const front = madd(target,unit(sub(pose.p,target)),Math.min(item.size*.64,Math.sqrt(d2)*.86))
    if (!unobstructed(space,pose.p,front,.04,item.support?.p)) continue
    if (item.support && recessed(item.support,pose.p,target,item.size)) continue
    best = score
    found = item
  }
  return found
}
