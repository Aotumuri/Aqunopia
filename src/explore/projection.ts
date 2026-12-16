import { clamp, PI, vec, type Vec } from '../core/math.ts'
import type { Reading } from '../state/session.ts'

export interface ChartView {
  spin:number
  tilt:number
  zoom:number
  center:Vec
  slice:number
  depth:number
  volume:boolean
}

// The chart knows only readings, saved sightings and supplied coordinates.
// Its geometry never queries the generator, even to set the depth range.
export function depthLimit(eye:Vec,samples:Reading[],marks:Vec[]) {
  let limit=Math.max(0,-eye.y)
  for(const point of samples) limit=Math.max(limit,-point[1])
  for(const point of marks) limit=Math.max(limit,-point.y)
  return Math.max(20,Math.ceil(limit/10)*10)
}

export function focusDepth(view:ChartView,p:Vec) {
  view.center={...p}
  view.depth=Math.min(0,p.y)
}

export function turn(view:ChartView,dx:number,dy:number) {
  if(view.volume) {
    view.spin+=dx*.009
    view.tilt=clamp(view.tilt-dy*.007,.05,PI*.47)
  } else {
    view.center.x-=dx/view.zoom
    view.center.z-=dy/view.zoom
  }
}

export function chartFrame(view:ChartView,width:number,height:number) {
  const {center,zoom,slice,depth}=view
  const angle=view.volume?view.spin:0, tilt=view.volume?view.tilt:0
  const s=Math.sin(angle), c=Math.cos(angle), h=Math.sin(tilt), t=Math.cos(tilt)
  // In section mode keep the selected level in the frame even if the
  // eye is hundreds of metres above it. Never flatten recorded heights.
  const level=slice?depth:center.y
  const inside=(y:number)=>!slice || Math.abs(y-depth)<=slice
  function project(x:number,y:number,z:number) {
    const a=x-center.x, b=y-level, d=z-center.z
    return [width*.5+zoom*(c*a-s*d),height*.5+zoom*((s*a+c*d)*t-b*h)]
  }
  const heading=(yaw:number)=>Math.atan2(Math.sin(yaw+angle),Math.cos(yaw+angle)*t)
  return {width,height,zoom,project,inside,heading,angle,t,level}
}

export type ChartFrame=ReturnType<typeof chartFrame>

// Pick the closest displayed measurement. For coincident readings prefer
// a visited point over a return from the floor or a vertical surface.
export function pickSample(frame:ChartFrame,samples:Reading[],marks:Vec[],x:number,y:number,radius:number) {
  let best=radius*radius,priority=-1,hit:Vec|undefined
  function test(a:number,b:number,d:number,rank:number) {
    if(!frame.inside(b)) return
    const [u,v]=frame.project(a,b,d)
    if(u<0 || v<0 || u>frame.width || v>frame.height) return
    const q=(x-u)**2+(y-v)**2
    if(q>best || (q===best && rank<=priority)) return
    best=q
    priority=rank
    hit=vec(a,b,d)
  }
  for(const [a,b,d,k] of samples) test(a,b,d,k===0?1:0)
  for(const p of marks) test(p.x,p.y,p.z,2)
  return hit
}
