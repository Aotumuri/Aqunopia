import { add, clamp, distance, dist2, dot, madd, scale, sub, unit, vec, type Vec } from '../core/math.ts'
import { gap, type Envelope } from './envelope.ts'
import type { Bed } from './ocean.ts'

import { faceGap, type Face } from './faces.ts'
export { facet } from './faces.ts'

type Shape = 'block' | 'round' | 'oval' | 'beam' | 'disc'
export type Solid = { form: Shape, p: Vec, r: Vec, c: number, s: number } | Face | Envelope

export const block = (p: Vec,r: Vec,yaw = 0): Solid =>
  ({ form:'block',p,r,c:Math.cos(yaw),s:Math.sin(yaw) })
export const cylinder = (p: Vec,r: number,h: number): Solid =>
  ({ form:'round',p,r:vec(r,h,r),c:1,s:0 })
// Flat faces normal to the local Z axis. A capsule would extend beyond
// each end by the radius, excluding the space directly in front of a face.
export const disc = (p: Vec,r: number,halfLength: number,yaw=0): Solid =>
  ({ form:'disc',p,r:vec(r,r,halfLength),c:Math.cos(yaw),s:Math.sin(yaw) })
export const ellipsoid = (p: Vec,r: Vec): Solid => ({ form:'oval',p,r,c:1,s:0 })
// A capsule stores its second endpoint in r, radius in c and inverse squared length in s.
export const beam = (p: Vec,q: Vec,r: number): Solid =>
  ({ form:'beam',p,r:q,c:r,s:1/Math.max(.000001,distance(p,q)**2) })

export function separation(solid: Solid, p: Vec,limit=2) {
  if(solid.form==='face') return faceGap(solid,p)
  if(solid.form==='beam') return beamGap(p,solid.p,solid.r,solid.c,solid.s,Infinity)
  const {p:o,r,c,s,form} = solid
  const dx = p.x-o.x, y = p.y-o.y, dz = p.z-o.z
  if (solid.form==='hull') return gap(solid,dx,y,dz,limit)
  if (form === 'oval') {
    const x2 = (dx/r.x)**2, y2 = (y/r.y)**2, z2 = (dz/r.z)**2
    const k = Math.sqrt(x2+y2+z2)
    if (k < .0001) return -Math.min(r.x,r.y,r.z)
    return k*(k-1)/Math.sqrt(x2/(r.x*r.x)+y2/(r.y*r.y)+z2/(r.z*r.z))
  }
  const h = Math.abs(y) - r.y
  if (form==='round') {
    const a = Math.hypot(dx,dz) - r.x
    return Math.min(0,Math.max(a,h)) + Math.hypot(Math.max(a,0),Math.max(h,0))
  }
  if (form==='disc') {
    const radial=Math.hypot(dx*c-dz*s,y)-r.x
    const axis=Math.abs(dx*s+dz*c)-r.z
    return Math.min(0,Math.max(radial,axis))+Math.hypot(Math.max(radial,0),Math.max(axis,0))
  }
  const a = Math.abs(dx*c-dz*s) - r.x
  const b = Math.abs(dx*s+dz*c) - r.z
  return Math.min(0, Math.max(a,b,h)) + Math.hypot(Math.max(a,0),Math.max(h,0),Math.max(b,0))
}

// Index all axes. Opposite floors of a high overhang should not share contact probes.
const BIN = 8, padding = 2
const key = (x: number,y: number,z: number) => x + '/' + y + '/' + z
// Only batch static hulls and spheres sharing exactly the same broad
// cells. Regrouping across a boundary would admit extra shapes when a
// large swimmer queries several cells at once.
class Cluster {
  readonly form='cluster'
  children:Solid[]=[]
  xMin=Infinity
  xMax=-Infinity
  yMin=Infinity
  yMax=-Infinity
  zMin=Infinity
  zMax=-Infinity

  add(item:Solid,xz:number,y:number) {
    const {p}=item
    this.xMin=Math.min(this.xMin,p.x-xz); this.xMax=Math.max(this.xMax,p.x+xz)
    this.yMin=Math.min(this.yMin,p.y-y); this.yMax=Math.max(this.yMax,p.y+y)
    this.zMin=Math.min(this.zMin,p.z-xz); this.zMax=Math.max(this.zMax,p.z+xz)
    this.children.push(item)
  }

  outside(p:Vec,best:number) {
    const h=Math.max(0,best)
    // A plane clearance of h allows h on *each* horizontal axis of
    // a rotated box, hence up to sqrt(2) times h in world coordinates.
    const w=h*Math.SQRT2
    return p.x<this.xMin-w || p.x>this.xMax+w || p.z<this.zMin-w || p.z>this.zMax+w ||
      p.y<this.yMin-h || p.y>this.yMax+h
  }
}
type Entry=Solid|Cluster

function beamGap(p:Vec,o:Vec,r:Vec,c:number,s:number,best:number) {
  const dx=p.x-o.x,y=p.y-o.y,dz=p.z-o.z
  const a=r.x-o.x,b=r.y-o.y,d=r.z-o.z
  const f=clamp((a*dx+b*y+d*dz)*s)
  const x=dx-a*f,h=y-b*f,z=dz-d*f,t=best+c
  // For a running minimum the sphere around the closest point has
  // radius best + c. Give ties and roundoff to the full norm.
  if(t<0 || x*x+h*h+z*z>t*t*(1+16*Number.EPSILON)) return best
  return Math.hypot(x,h,z)-c
}

function nearest(items:Set<Entry>,p:Vec,best:number,host?:Vec) {
  for(const item of items) {
    if(item.form==='cluster') {
      if(item.outside(p,best)) continue
      for(const child of item.children) if(child.p!==host)
        best=Math.min(best,separation(child,p,Math.min(best,2)))
    } else if(item.p!==host) {
      // Only a face with a closer supporting plane can win this minimum.
      const limit=Math.min(best,2)
      const gap=item.form==='face'?faceGap(item,p,limit):
        item.form==='beam'?beamGap(p,item.p,item.r,item.c,item.s,best):separation(item,p,limit)
      best=Math.min(best,gap)
    }
  }
  return best
}

export class Obstacles {
  // Coarse shapes remain available beyond the precision contact bins.
  // A long swimmer must start turning well before it meets a surface.
  horizons=new Set<{p:Vec,radius:number}>()
  bins = new Map<string, Set<Entry>>()
  size = 0

  include(items: Solid[],fixed=false) {
    const groups=fixed?new Map<string,Cluster>():undefined
    const affected: [string,Entry][] = []
    for (const item of items) {
      const {p,r,c,form}=item
      const span=form==='beam' || form==='face'
      const a=span?r:p, b=item.form==='face'?item.q:p
      const xz=padding+(span?c:Math.hypot(r.x,r.z))
      const y=padding+(span?c:r.y)
      const xMin=Math.floor((Math.min(a.x,b.x,p.x)-xz)/BIN)
      const xMax=Math.floor((Math.max(a.x,b.x,p.x)+xz)/BIN)
      const yMin=Math.floor((Math.min(a.y,b.y,p.y)-y)/BIN)
      const yMax=Math.floor((Math.max(a.y,b.y,p.y)+y)/BIN)
      const zMin=Math.floor((Math.min(a.z,b.z,p.z)-xz)/BIN)
      const zMax=Math.floor((Math.max(a.z,b.z,p.z)+xz)/BIN)
      let entry:Entry=item
      if(groups && (form==='hull' || (form==='oval' && r.x===r.y && r.y===r.z))) {
        const signature=key(xMin,yMin,zMin)+' '+key(xMax,yMax,zMax)
        let group=groups.get(signature)
        if(!group) groups.set(signature,group=new Cluster())
        group.add(item,xz-padding,y-padding)
        if(group.children.length>1) continue
        entry=group
      }
      for(let i=xMin;i<=xMax;i++) for(let j=yMin;j<=yMax;j++) for(let t=zMin;t<=zMax;t++) {
        const k=key(i,j,t)
        if (!this.bins.has(k)) this.bins.set(k,new Set())
        this.bins.get(k)!.add(entry)
        affected.push([k,entry])
      }
    }
    this.size += items.length
    return () => {
      for (const [k,item] of affected) {
        const bin = this.bins.get(k)!
        bin.delete(item)
        if (!bin.size) this.bins.delete(k)
      }
      this.size -= items.length
    }
  }

  clearance(p: Vec,reach=padding,host?:Vec) {
    // Each obstacle already includes a halo. Only a wider query needs
    // adjacent cells, and only where its excess crosses a grid boundary.
    if(reach<=padding) {
      const bin=this.bins.get(key(Math.floor(p.x/BIN),Math.floor(p.y/BIN),Math.floor(p.z/BIN)))
      return bin?nearest(bin,p,reach,host):reach
    }
    const r=reach-padding
    let best=reach
    for(let x=Math.floor((p.x-r)/BIN);x<=Math.floor((p.x+r)/BIN);x++)
      for(let y=Math.floor((p.y-r)/BIN);y<=Math.floor((p.y+r)/BIN);y++)
        for(let z=Math.floor((p.z-r)/BIN);z<=Math.floor((p.z+r)/BIN);z++) {
          const bin=this.bins.get(key(x,y,z))
          if(bin) best=nearest(bin,p,best,host)
        }
    return best
  }
}

export interface WaterSpace {
  floor: Bed
  obstacles: Obstacles
  surface: number
}

function bottom(space: WaterSpace, p: Vec, r: number) {
  const {floor} = space
  const center = floor(p.x,p.z)
  const side = .8*r
  return Math.max(center+r, Math.max(floor(p.x+side,p.z),floor(p.x-side,p.z),
    floor(p.x,p.z+side),floor(p.x,p.z-side))+.6*r)
}

export function free(space: WaterSpace, p: Vec, r: number,host?:Vec) {
  return p.y <= space.surface-r && p.y >= bottom(space,p,r) && space.obstacles.clearance(p,r,host) >= r
}

function gradient(obstacles:Obstacles,p:Vec,r:number,delta=.008) {
  const field = (x: number,y: number,z: number) => obstacles.clearance(vec(p.x+x,p.y+y,p.z+z),r+delta)
  return unit(vec(field(delta,0,0)-field(-delta,0,0),
    field(0,delta,0)-field(0,-delta,0),field(0,0,delta)-field(0,0,-delta)))
}

// Following one wall into another can invalidate an otherwise good
// tangent. Recheck each contact, bounding the whole displacement by
// the original step. Do not create motion away from an idle command.
function slide(space:WaterSpace,start:Vec,d:Vec,r:number,contact:Vec) {
  const limit=dot(d,d)
  if(limit<1.e-12) return
  let q=contact
  for(let i=0;i<6;i++) {
    const moved=dist2(start,q)
    if(moved>limit) q=madd(start,sub(q,start),Math.sqrt(limit/moved))
    const gap=space.obstacles.clearance(q,r)
    if(gap>=r) {
      if(dot(sub(q,start),d)>0 && free(space,q,r)) return q
      return
    }
    const normal=gradient(space.obstacles,q,r,.002)
    q=madd(q,normal,r-gap+.00001)
  }
}

// Resolve uphill motion against the supporting slope. A vertical lift
// alone adds distance to a horizontal command. Sample the same footprint
// as free(), since a neighbouring triangle can carry the contact.
function uphill(space:WaterSpace,start:Vec,d:Vec,r:number,p:Vec,base:number) {
  const limit=dot(d,d)
  const bound=(Math.sqrt(limit)+Math.max(1,Math.abs(p.x),Math.abs(p.z))*Number.EPSILON)**2
  for(let i=0;i<3;i++) {
    const n=bedNormal(space,p,r)
    p=madd(p,n,(base-p.y)*n.y/dot(n,n))
    const moved=dist2(start,p)
    if(moved>limit) p=madd(start,sub(p,start),Math.sqrt(limit/moved))
    base=bottom(space,p,r)
    // Quantisation at a far-away contact or a second supporting
    // triangle can leave the projection just under the floor.
    const q=vec(p.x,Math.max(base,p.y),p.z)
    if(dot(sub(q,start),d)>0 && dist2(start,q)<=bound) return q
    if(p.y>=base) break
  }
  // At a change of slope a tangent to one face can enter the next.
  for(let t=.5;t>=1/16;t*=.5) {
    const q=madd(start,d,t)
    q.y=Math.max(q.y,bottom(space,q,r))
    if(dot(sub(q,start),d)>0 && dist2(start,q)<=bound) return q
  }
}

function step(space: WaterSpace, start: Vec, d: Vec, r: number) {
  let p = add(start,d)
  const {surface,obstacles} = space
  let base = bottom(space,p,r)
  if(base>p.y && base>start.y+Math.abs(d.y)) {
    const q=uphill(space,start,d,r,p,base)
    if(q) { p=q; base=p.y }
  } else p.y=Math.max(p.y,base)
  p.y = Math.min(p.y,surface-r)
  const clearance=obstacles.clearance(p,r)
  if (clearance>=r && p.y>=base) return p

  const normal=gradient(obstacles,p,r)
  // Retain the valid fraction of a head-on step, independent of speed.
  // Refine overlapping contacts before the single-axis fallbacks.
  if(clearance<r && dot(normal,d)<0) {
    const contact=madd(p,normal,r-clearance+.00001)
    if(dist2(start,contact)<=dot(d,d) && free(space,contact,r)) return contact
    const next=slide(space,start,d,r,contact)
    if(next) return next
  }
  const along = madd(d,normal,-Math.min(0,dot(d,normal)))
  for (const v of [along,vec(d.x,d.y,0),vec(0,d.y,d.z),vec(d.x,0,d.z),vec(0,d.y,0)]) {
    const next = add(start,v)
    if (free(space,next,r)) return next
  }
  return start
}

function bedNormal(space:WaterSpace,p:Vec,r:number) {
  const e=1/512 // Exactly representable even at the travel horizon.
  const h=(x:number,z:number)=>bottom(space,vec(p.x+x,0,p.z+z),r)
  return vec(h(-e,0)-h(e,0),2*e,h(0,-e)-h(0,e))
}

interface Plane {n:Vec, minimum:number}

// Include two short probes where the stroke leaves a supporting face.
const fractions=[1/128,1/64,...Array.from({length:32},(_,i)=>(i+1)/32)]

function firstBlock(space:WaterSpace,start:Vec,v:Vec,r:number) {
  for(let j=0;j<fractions.length;j++){
    const t=fractions[j],p=madd(start,v,t)
    const base=bottom(space,p,r)
    if(p.y<base){
      const n=unit(bedNormal(space,p,r))
      return {j,n,minimum:dot(v,n)+(base-p.y+.000002)*n.y/t}
    }
    if(p.y>space.surface-r)
      return {j,n:vec(0,-1,0),minimum:(start.y+r-space.surface)/t}
    const gap=space.obstacles.clearance(p,r)
    if(gap<r) {
      const n=gradient(space.obstacles,p,r,.001)
      return {j,n,minimum:dot(v,n)+(r-gap+.000002)/t}
    }
  }
}

// A second correction at an acute corner can undo the first. Retain
// both support planes while resolving the remaining component.
function clip(v:Vec,{n,minimum}:Plane,last?:Plane) {
  const q=madd(v,n,minimum-dot(v,n))
  if(!last) return q
  const c=dot(last.n,n),loss=last.minimum-dot(last.n,q)
  if(loss<=0 || c*c>.9999) return q
  return madd(q,madd(last.n,n,-c),loss/(1-c*c))
}

// A short command can end beyond the edge that first obstructed it.
// Refine only a stalled step and keep its last clear sample.
function alongEdge(space:WaterSpace,start:Vec,d:Vec,r:number,previous:Vec) {
  const limit=dot(d,d),span=r+Math.sqrt(limit)
  if(space.obstacles.clearance(start,span)>=span) return previous
  let v=d,last:Plane|undefined
  // The separation margin of a direct hit can lie behind a valid
  // starting point. Keep the eye still when already in contact.
  let advance=dot(sub(previous,start),d)
  let best=advance<=0 && free(space,start,r)?start:previous
  advance=Math.max(0,advance)
  for(let i=0;i<7;i++){
    const block=firstBlock(space,start,v,r)
    const t=block?fractions[block.j-1]??0:1
    const projection=dot(v,d)*t
    if(projection>advance && (!block || !firstBlock(space,start,scale(v,t),r))) {
      best=madd(start,v,t)
      advance=projection
    }
    if(!block)break
    // Keep clearance at the sampled fraction and at the end. A plane
    // found near the start can cut off the rest of the same stroke.
    if(block.minimum<0) block.minimum*=fractions[block.j]
    v=clip(v,block,last)
    last=block
    const speed=dot(v,v)
    if(dot(v,d)<=advance+1e-10 || speed<1e-12)break
    if(speed>limit)v=scale(v,Math.sqrt(limit/speed))
  }
  return best
}

function traverse(space:WaterSpace,start:Vec,delta:Vec,r:number,steer:boolean) {
  const n = Math.max(1,Math.ceil(Math.hypot(delta.x,delta.y,delta.z)/Math.min(r*.62,.18)))
  const d = scale(delta,1/n)
  let p = start
  const limit=dot(d,d)
  for(let i=0;i<n;i++) {
    const q=step(space,p,d,r)
    const stalled=steer && limit>1e-10 && dist2(q,p)<.08**2*limit
    p=stalled?alongEdge(space,p,d,r,q):q
  }
  return p
}

// A short push from another swimmer and a command to swim along
// a surface have different purposes. Preserve passive corrections.
export function sweep(space:WaterSpace,start:Vec,delta:Vec,r=.29) {
  return traverse(space,start,delta,r,false)
}

export function stroke(space:WaterSpace,start:Vec,delta:Vec) {
  return traverse(space,start,delta,.29,true)
}

export function unobstructed(space: WaterSpace, start: Vec, end: Vec, radius = .1,host?:Vec) {
  const v = sub(end,start)
  const n = Math.ceil(distance(start,end)/Math.max(.15,Math.min(.55,2*radius)))
  for (let i = 1; i <= n; i++) if (!free(space,madd(start,v,i/n),radius,host)) return false
  return true
}
