import { clamp, TAU, type Vec } from '../core/math.ts'
import { stacks, type ChartFrame } from '../explore/projection.ts'
import type { Reading } from '../state/session.ts'
import { seabed, solid, type ReturnLayer } from './return-layer.ts'
import { grid, directions } from './graticule.ts'

type Pen=CanvasRenderingContext2D

function sounding(p:Pen,x:number,y:number,r:number,hue:string,wall:boolean,t:number) {
  p.fillStyle=hue
  p.beginPath()
  if(wall) {
    p.moveTo(x,y-r)
    p.lineTo(x+r,y)
    p.lineTo(x,y+r)
    p.lineTo(x-r,y)
  } else p.ellipse(x,y,r,r*Math.max(.49,t),0,0,TAU)
  p.fill()
}

function lead(p:Pen,x:number,y:number,base:number,unit:number) {
  if(Math.abs(base-y)<unit*7) return
  p.strokeStyle='#7ecbdb77'
  p.lineWidth=.8*unit
  p.setLineDash([2*unit,3*unit])
  p.beginPath()
  p.moveTo(x,y)
  p.lineTo(x,base)
  p.stroke()
  p.setLineDash([])
}

// Returns are points, never a filled terrain mesh across unseen water.
// In relief, thin drop lines locate sparse returns on the reference plane.
function samples(p:Pen,f:ChartFrame,layer:ReturnLayer,readings:Reading[],unit:number) {
  const {width,height,zoom,project,inside,t}=f
  const r=clamp(zoom*.56,2.15*unit,5.8*unit)
  const path:number[]=[]
  const sparse=readings.length<240
  const leads=new Set<number>()
  const interval=unit*22
  const dense=zoom<unit*1.36 && readings.length>4096
  if(dense) layer.start(f,unit)
  for(const [x,y,z,kind] of readings) {
    if(!inside(y)) continue
    const [u,v]=project(x,y,z)
    if(u<0 || u>width || v<0 || v>height) continue
    if(t<1) {
      const cell=Math.floor(u/interval)+4096*Math.floor(v/interval)
      if(sparse || !leads.has(cell)) {
        const base=project(x,f.level,z)[1]
        if(Math.abs(v-base)>unit*7) {
          lead(p,u,v,base,unit)
          leads.add(cell)
        }
      }
    }
    if(!kind) { path.push(u,v);continue }
    const wall=kind===2
    const band=clamp(Math.floor((f.level-y+4)/3),0,seabed.length-1)
    if(dense) {
      layer.put(u,v,wall,band)
      continue
    }
    const hue=wall?solid:seabed[band]
    if(sparse) {
      p.globalAlpha=.19
      sounding(p,u,v,r*2,hue,wall,t)
    }
    p.globalAlpha=.86
    sounding(p,u,v,r,hue,wall,t)
  }
  p.globalAlpha=1
  if(dense) layer.paint(p,f)
  for(let i=0;i<path.length;i+=2) {
    sounding(p,path[i],path[i+1],unit*4,'#002734',false,1)
    sounding(p,path[i],path[i+1],unit*2.8,'#9fffe1',false,1)
  }
}

function pin(p:Pen,f:ChartFrame,v:Vec,r:number,colour:string,unit:number) {
  if(!f.inside(v.y)) return
  const [x,y]=f.project(v.x,v.y,v.z)
  if(x<0||x>f.width||y<0||y>f.height) return
  lead(p,x,y,f.project(v.x,f.level,v.z)[1],unit)
  p.beginPath()
  p.arc(x,y,r*unit,0,TAU)
  p.strokeStyle='#021829'
  p.lineWidth=unit*3.5
  p.stroke()
  p.strokeStyle=colour
  p.lineWidth=unit*1.65
  p.stroke()
}

function focus(p:Pen,f:ChartFrame,v:Vec,unit:number) {
  if(!f.inside(v.y)) return
  const [x,y]=f.project(v.x,v.y,v.z),row=f.depthLine(v.y)
  if(x<0 || y<0 || x>f.width || y>f.height) return
  const ink='#93ffeb'
  if(f.t<1 && row>=14*unit && row<=f.height-14*unit) {
    p.strokeStyle='#98fff2b5'
    p.lineWidth=unit
    p.setLineDash([4*unit,5*unit])
    p.beginPath()
    p.moveTo(0,row)
    p.lineTo(x,y)
    p.stroke()
    p.setLineDash([])
    p.fillStyle=ink
    p.beginPath()
    p.moveTo(0,row-4*unit)
    p.lineTo(6*unit,row)
    p.lineTo(0,row+4*unit)
    p.fill()
  }
  pin(p,f,v,15,ink,unit)
  p.save()
  p.translate(x,y)
  p.scale(unit,unit)
  p.strokeStyle=ink
  p.lineWidth=2
  for(let i=0;i<4;i++) {
    p.beginPath()
    p.moveTo(19,0)
    p.lineTo(23,0)
    p.stroke()
    p.rotate(TAU/4)
  }
  p.restore()
}

function cursor(p:Pen,f:ChartFrame,eye:Vec,yaw:number,unit:number) {
  if(!f.inside(eye.y)) return
  const [x,y]=f.project(eye.x,eye.y,eye.z)
  p.save()
  p.translate(x,y)
  p.scale(unit,unit)
  p.rotate(f.heading(yaw))
  p.strokeStyle='#b5fffe8f'
  p.lineWidth=1
  p.beginPath()
  p.arc(0,0,15,-1.18,1.18)
  p.stroke()
  p.beginPath()
  p.arc(0,0,15,Math.PI-1.18,Math.PI+1.18)
  p.stroke()
  p.fillStyle='#f6ffff'
  p.strokeStyle='#073246'
  p.lineWidth=2
  p.beginPath()
  p.moveTo(0,-12)
  p.lineTo(7.8,8)
  p.lineTo(0,4)
  p.lineTo(-7.8,8)
  p.closePath()
  p.stroke()
  p.fill()
  p.restore()
}

export function soundings(p:Pen,frame:ChartFrame,layer:ReturnLayer,readings:Reading[],marks:Vec[],
  eye:Vec,yaw:number,target:Vec|null,selected?:Vec) {
  const unit=frame.width/p.canvas.clientWidth
  const range=grid(p,frame,unit)
  samples(p,frame,layer,readings,unit)
  const places=stacks(frame,marks,unit*13)
  if(places.length>80) p.globalAlpha=.63
  for(const {p:m,count} of places){
    pin(p,frame,m,count>1?4.2:6.5,'#f3faff',unit)
    if(count>1) {
      const [x,y]=frame.project(m.x,m.y,m.z)
      sounding(p,x,y,unit*1.26,'#f3faff',false,1)
    }
  }
  p.globalAlpha=1
  directions(p,frame,range.r,unit,[selected,eye,target])
  if(target) pin(p,frame,target,11,'#ffcf82',unit)
  if(selected) focus(p,frame,selected,unit)
  cursor(p,frame,eye,yaw,unit)
  return range
}
