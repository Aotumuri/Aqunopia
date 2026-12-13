import { add, dot, heading, inclination, scale, sub, vec, type Vec } from '../core/math.ts'
import { axes } from '../world/envelope.ts'
import { sail, type Stroke } from './sail.ts'
import { supports } from './supports.ts'
import { sleeper } from './sleeper-body.ts'
import { sweepTail } from './sleeper.ts'

interface Frame {
  p:Vec
  x:Vec
  y:Vec
  z:Vec
}

function prepared(hulls:typeof supports) {
  return hulls.map(([index,parent,pivot,mm])=>({
    index,parent,pivot:vec(...pivot),planes:mm.map(d=>d*.001)
  }))
}

const disc=prepared(supports)
const shark=prepared(sleeper)
interface Skin {
  frames:Frame[]
  joints:typeof disc
}

function rotate(f:Frame,p:Vec) {
  const {x,y,z}=f
  return vec(x.x*p.x+y.x*p.y+z.x*p.z,x.y*p.x+y.y*p.y+z.y*p.z,x.z*p.x+y.z*p.y+z.z*p.z)
}

// YZX, just as in the skin pass. Each rotation pivots about an absolute
// point of the rest mesh, then inherits all the preceding joint rotations.
function axesAt(bank:number,yaw:number,pitch:number) {
  const a=Math.cos(bank),b=Math.sin(bank),c=Math.cos(yaw),d=Math.sin(yaw)
  const e=Math.cos(pitch),f=Math.sin(pitch)
  return {x:vec(c*e,f,-d*e),y:vec(d*b-c*f*a,e*a,c*b+d*f*a),z:vec(d*a+c*f*b,-e*b,c*a-d*f*b)}
}

export function articulation(velocity:Vec,motion:Stroke,kind:'veil'|'sleeper'='veil'):Skin {
  const joints=kind==='sleeper'?shark:disc
  const pose=kind==='sleeper'?sweepTail:sail
  const pitch=inclination(velocity)
  const frames:Frame[]=[{p:vec(),...axesAt(motion.bank,Math.PI/2-heading(velocity),pitch)}]
  const turns:ReturnType<typeof axesAt>[]=[]
  pose((i,x,y,z)=>{if(i<35) turns[i]=axesAt(x,y,z)},motion,pitch)
  for(const {index,parent,pivot} of joints) {
    if(parent<0) continue
    const f=frames[parent],turn=turns[index]
    const x=rotate(f,turn.x),y=rotate(f,turn.y),z=rotate(f,turn.z)
    const child={x,y,z,p:vec()}
    child.p=add(f.p,sub(rotate(f,pivot),rotate(child,pivot)))
    frames[index]=child
  }
  return {frames,joints}
}

function local(f:Frame,p:Vec) {
  const v=sub(p,f.p)
  return vec(dot(f.x,v),dot(f.y,v),dot(f.z,v))
}

// Intersect the half-spaces of each joint in its bind frame. A positive
// separation is a lower bound on distance from the convex hull. The first
// six normals give a cheap box rejection for most of the moving parts.
export function clearance({frames,joints}:Skin,point:Vec,limit=Infinity,only?:number) {
  let distance=limit,joint=-1,plane=0
  outer:for(const {index,planes} of joints) {
    if(only!==undefined && only!==index) continue
    const p=local(frames[index],point)
    let max=-Infinity,face=0
    for(let i=0;i<axes.length;i++) {
      const gap=dot(axes[i],p)-planes[i]
      if(gap>=distance) continue outer
      if(gap>max) { max=gap;face=i }
    }
    distance=max
    plane=face
    joint=index
  }
  return {distance,joint,normal:joint<0?vec():rotate(frames[joint],axes[plane])}
}

export function skinPoint(body:Skin,point:Vec,origin:Vec,size:number,limit:number) {
  const localPoint=scale(sub(point,origin),1/size)
  const hit=clearance(body,localPoint,limit/size)
  hit.distance*=size
  return hit
}
