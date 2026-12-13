import { add, distance, dot, look, madd, scale, unit, vec, type Vec } from '../core/math.ts'
import type { Column } from './scenery.ts'
import { free, unobstructed, type WaterSpace } from '../world/solids.ts'

// Look beyond the local collision search. A dive toward a distant coordinate
// often points into the next ridge. Follow its upper tangent until it falls
// away, then resume descent. These queries never add chart samples.
export function terrainBearing(space: WaterSpace, start: Vec, goal: Vec, pace: number) {
  const x=goal.x-start.x, z=goal.z-start.z
  const span=Math.hypot(x,z), rise=goal.y-start.y
  const direct=unit(vec(x,rise,z))
  if(span<4) return direct
  const dx=x/span, dz=z/span
  const ahead=Math.min(span,Math.max(44,Math.min(148,pace*17)))
  let slope=rise/span
  for(let d=1.4;d<ahead;d+=d<14?1.4:d<52?3:6) {
    const h=space.floor(start.x+d*dx,start.z+d*dz)
    const gap=Math.max(.5,Math.min(5.5,.54+d*.24,.52+(span-d)*.27))
    const y=Math.min(space.surface-.8,h+gap)
    slope=Math.max(slope,(y-start.y)/d)
  }
  return unit(vec(dx,slope,dz))
}

type Node = { p: Vec, parent?: Node, distance: number, score: number }
const neighbors: Vec[] = []
for (let i=-1;i<=1;i++) for(let j=-1;j<=1;j++) for(let k=-1;k<=1;k++)
  if (i*i+j*j+k*k>0 && i*i+j*j+k*k<=2) neighbors.push(vec(i,j,k))

// A bounded local search is reserved for blocked approaches. Its destination
// is a short look-ahead point. Never materialize a world-scale route.
export function detour(space: WaterSpace, origin: Vec, goal: Vec, maxNodes = 180) {
  const cell = 1.7, r = .43
  const root: Node = {p:origin, distance:0, score:distance(origin,goal)}
  const best = new Map<string,number>()
  const open = [root]
  let closest = root, inspected = 0
  while(open.length && inspected++ < maxNodes) {
    let min = 0
    for (let i=1;i<open.length;i++) if(open[i].score<open[min].score) min = i
    const current = open[min]
    open[min] = open[open.length-1]
    open.pop()
    const h = distance(current.p,goal)
    if(h<distance(closest.p,goal)) closest = current
    if(h<cell && unobstructed(space,current.p,goal,r)) {
      closest = {p:goal,parent:current,distance:current.distance+h,score:0}
      break
    }
    for(const d of neighbors) {
      const p = madd(current.p,d,cell)
      const k = [Math.round((p.x-origin.x)/cell),Math.round((p.y-origin.y)/cell),
        Math.round((p.z-origin.z)/cell)].join(',')
      const cost = current.distance + distance(p,current.p)
      if ((best.get(k) ?? Infinity)<=cost || !free(space,p,r) || !unobstructed(space,current.p,p,r)) continue
      best.set(k,cost)
      open.push({p,parent:current,distance:cost,score:cost+distance(p,goal)*1.23})
    }
  }
  const path: Vec[] = []
  for(let node: Node | undefined=closest;node?.parent;node=node.parent) path.push(node.p)
  return path.reverse()
}

// A near blade can enter the lens while travelling between two clear
// compositions. Treat its stipe as a soft penalty on this short segment.
// Ignore stems behind the swimmer so an escape direction stays available.
function foliage(start:Vec,v:Vec,reach:number,columns:Column[]) {
  let cover=0
  const length2=Math.max(.001,v.x*v.x+v.z*v.z)
  for(const {p,height,radius} of columns) {
    const dx=p.x-start.x,dz=p.z-start.z
    const projection=(dx*v.x+dz*v.z)/length2
    if(projection<0) continue
    const t=Math.min(reach,projection)
    const rise=start.y+v.y*t-p.y
    if(rise<-.28 || rise>height+.37) continue
    const ratio=((dx-v.x*t)**2+(dz-v.z*t)**2)/(radius+.35)**2
    if(ratio<1) cover=Math.max(cover,(1-ratio)*(1-.27*t/reach))
  }
  return cover
}

export function bearing(space: WaterSpace,start: Vec,desired: Vec,prior: Vec,reach: number,columns:Column[]=[]) {
  let best = -Infinity, choice = vec()
  const options = [desired,unit(add(desired,prior)),prior]
  for(const pitch of [0,.53,-.53,1.23,-1.23]) {
    const count = Math.abs(pitch)>1?4:10
    for(let i=0;i<count;i++) options.push(look(i*Math.PI*2/count,pitch))
  }
  for (const v of options) {
    const direction = unit(v)
    let clear = 0
    for(let d=.42;d<=reach;d+=.53) {
      if(!free(space,madd(start,direction,d),.34)) break
      clear = d
    }
    if(clear<.65) continue
    let score = dot(desired,direction)*1.32 + dot(prior,direction)*.47 + 1.76*clear/reach
    if(columns.length && score>best) score-=.807*foliage(start,direction,clear,columns)
    if (score>best) { best = score; choice = scale(direction,Math.min(1,clear/2.25)) }
  }
  return choice
}
