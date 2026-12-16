import { clamp, TAU, type Vec } from '../core/math.ts'
import type { ChartFrame } from '../explore/projection.ts'
import type { Reading } from '../state/session.ts'

type Context=CanvasRenderingContext2D

function grid(ctx:Context,{width,height,t}:ChartFrame) {
  ctx.clearRect(0,0,width,height)
  ctx.save()
  ctx.translate(width/2,height/2)
  ctx.strokeStyle='#709dba40'
  ctx.lineWidth=1
  for(let i=1;i<8;i++){
    ctx.beginPath()
    ctx.ellipse(0,0,i*115,i*115*t,0,0,TAU)
    ctx.stroke()
  }
  ctx.strokeStyle='#85e8e54a'
  ctx.beginPath()
  ctx.moveTo(-12,0)
  ctx.lineTo(12,0)
  ctx.moveTo(0,-12)
  ctx.lineTo(0,12)
  ctx.stroke()
  ctx.restore()
}

function compass(ctx:Context,frame:ChartFrame,scale:number) {
  const angle=frame.heading(0)
  ctx.save()
  ctx.translate(frame.width-78*scale,76*scale)
  ctx.scale(scale,scale)
  ctx.fillStyle='#041b29de'
  ctx.beginPath()
  ctx.arc(0,0,63,0,TAU)
  ctx.fill()
  ctx.rotate(angle)
  ctx.fillStyle='#c9f5f4'
  ctx.beginPath()
  ctx.moveTo(0,-30)
  ctx.lineTo(10,14)
  ctx.lineTo(0,6)
  ctx.lineTo(-10,14)
  ctx.fill()
  ctx.translate(0,-47)
  ctx.rotate(-angle)
  ctx.font='bold 22px sans-serif'
  ctx.textAlign='center'
  ctx.fillText('N',0,6)
  ctx.restore()
}

function pin(ctx:Context,frame:ChartFrame,p:Vec,r:number,colour:string,stem:boolean) {
  const {project,inside,width,height}=frame
  if(!inside(p.y)) return
  const [u,v]=project(p.x,p.y,p.z)
  if(u<0||u>width||v<0||v>height) return
  ctx.strokeStyle=colour
  if(stem) {
    const [,base]=project(p.x,frame.level,p.z)
    if(Math.abs(v-base)>r+8){
      ctx.lineWidth=1.5
      ctx.setLineDash([5,5])
      ctx.beginPath()
      ctx.moveTo(u,v+Math.sign(base-v)*r)
      ctx.lineTo(u,base)
      ctx.stroke()
      ctx.setLineDash([])
    }
  }
  ctx.lineWidth=3
  ctx.beginPath()
  ctx.arc(u,v,r,0,TAU)
  ctx.stroke()
}

export function soundings(ctx:Context,frame:ChartFrame,readings:Reading[],marks:Vec[],
  eye:Vec,yaw:number,target:Vec|null,selected?:Vec) {
  grid(ctx,frame)
  const {width,height,zoom,project,inside,t}=frame
  const scale=clamp(width/(ctx.canvas.clientWidth || width)*.49,1,2)
  const size=clamp(zoom*.52,2*scale,10)
  // In an oblique view a vertical wall still needs a visible height.
  // A track remains a set of measured positions, even across a gap.
  for(const [x,y,z,k] of readings){
    if(!inside(y)) continue
    const [u,v]=project(x,y,z)
    if(u<0||u>width||v<0||v>height) continue
    ctx.fillStyle=k===0?'#85ffdd':k===2?'#b4bceaac':'hsla('+clamp(188-y*.25,185,246)+',72%,63%,.7)'
    ctx.beginPath()
    ctx.ellipse(u,v,k===0?4*scale:size,k===0?4*scale:k===2?size*.8:Math.max(1.3*scale,size*t),0,0,TAU)
    ctx.fill()
  }
  for(const p of marks) pin(ctx,frame,p,9*scale,'#f3f7ff',true)
  if(target) pin(ctx,frame,target,15*scale,'#ffcf82',true)
  if(selected) pin(ctx,frame,selected,21*scale,'#70f3e5',true)
  compass(ctx,frame,scale)
  if(!inside(eye.y)) return
  const [px,py]=project(eye.x,eye.y,eye.z)
  ctx.save()
  ctx.translate(px,py)
  ctx.scale(scale,scale)
  ctx.rotate(frame.heading(yaw))
  ctx.fillStyle='#f5fffc'
  ctx.strokeStyle='#083340'
  ctx.lineWidth=3
  ctx.beginPath()
  ctx.moveTo(0,-21)
  ctx.lineTo(14,16)
  ctx.lineTo(0,9)
  ctx.lineTo(-14,16)
  ctx.closePath()
  ctx.stroke()
  ctx.fill()
  ctx.restore()
}
