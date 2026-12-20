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
  const inside=(y:number)=>!slice || Math.abs(y-depth)<=slice+1e-8
  function project(x:number,y:number,z:number) {
    const a=x-center.x, b=y-level, d=z-center.z
    return [width*.5+zoom*(c*a-s*d),height*.5+zoom*((s*a+c*d)*t-b*h)]
  }
  const heading=(yaw:number)=>Math.atan2(Math.sin(yaw+angle),Math.cos(yaw+angle)*t)
  const depthLine=(y:number)=>height*.5-zoom*(y-level)*h
  return {width,height,zoom,project,inside,heading,angle,t,level,depthLine}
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

// Translate the chosen plane so that the point under one contact remains
// under it after scaling. The terms for height cancel at every depth.
export function grip(view:ChartView,factor:number,ax=0,ay=0,bx=ax,by=ay) {
  const zoom=clamp(view.zoom*factor,.013,88)
  const angle=view.volume?view.spin:0
  const dx=ax/view.zoom-bx/zoom
  const dz=(ay/view.zoom-by/zoom)/(view.volume?Math.cos(view.tilt):1)
  const c=Math.cos(angle),s=Math.sin(angle)
  view.center.x+=dx*c+dz*s
  view.center.z+=dz*c-dx*s
  view.zoom=zoom
}

// A readable 1–2–5 ladder. The bar and rings share one real distance.
export function division(target:number) {
  const unit=10**Math.floor(Math.log10(target))
  const step=target/unit
  return unit*(step<Math.SQRT2?1:step<Math.sqrt(10)?2:step<Math.sqrt(50)?5:10)
}

// A screen-parallel depth scale in the section through the chart centre.
// A metre along the vertical shortens with the sine of the viewing angle.
export function levelRuler(frame:ChartFrame,unit:number) {
  const metresToPixels=Math.sqrt(1-frame.t**2)*frame.zoom/unit
  const center=frame.height/(2*unit)
  const reference=-frame.level
  if(metresToPixels<.00001) return []
  const step=division(42/metresToPixels)
  const bound=Math.ceil(center/(step*metresToPixels))
  const marks=[]
  for(let i=-bound;i<=bound;i++) {
    const depth=reference+i*step,top=center+i*step*metresToPixels
    if(depth<0 || top<14 || top>2*center-14) continue
    marks.push({depth,top,primary:i===0})
  }
  return marks
}

// A stack always sits on a recorded position. Keep the most recent
// member as its anchor and use the full record for picking or search.
export function stacks(frame:ChartFrame,marks:Vec[],spacing:number) {
  interface Stack {p:Vec,x:number,y:number,count:number}
  const result:Stack[]=[]
  const columns=2+Math.ceil(frame.width/spacing)
  const cells=new Map<number,Stack>()
  // One per cell. Compare neighbours as well so only anchors separated
  // by a visible gap get distinct rings when a mark straddles the grid.
  for(let n=marks.length-1;n>=0;n--) {
    const p=marks[n]
    if(!frame.inside(p.y)) continue
    const [x,y]=frame.project(p.x,p.y,p.z)
    if(x<0 || y<0 || x>frame.width || y>frame.height) continue
    const key=Math.floor(x/spacing)+Math.floor(y/spacing)*columns
    let found=cells.get(key)
    for(let i=-1;i<=1 && !found;i++) for(let j=-1;j<=1 && !found;j++) {
      const other=cells.get(key+i*columns+j)
      if(other && (x-other.x)**2+(y-other.y)**2<spacing**2) found=other
    }
    if(found) {found.count++;continue}
    const group={p,x,y,count:1}
    result.push(group)
    cells.set(key,group)
  }
  return result
}
