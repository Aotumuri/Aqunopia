import { clamp, PI, smooth, TAU } from '../core/math.ts'
import { arrival,phase } from './sequence.ts'

type Pen=CanvasRenderingContext2D
export interface Contact {
  angle:number
  distance:number
  radius:number
  active:boolean
}
export interface Surface {
  width:number
  height:number
  contacts:Contact[]
}

export function light(p:Pen,x:number,y:number,r:number,intensity:number) {
  if(intensity<=0) return
  const field=p.createRadialGradient(x,y,0,x,y,r)
  field.addColorStop(0,'#f6ffff')
  field.addColorStop(.07,'#a3faffee')
  field.addColorStop(.26,'#3de6ffc2')
  field.addColorStop(.6,'#27b2ff3b')
  field.addColorStop(1,'#0278dc00')
  p.save()
  p.globalAlpha=clamp(intensity)
  p.fillStyle=field
  p.fillRect(x-r,y-r,r*2,r*2)
  p.restore()
}

export function beam(p:Pen,x:number,y:number,u:number,v:number,t:number,rest:number) {
  if(t<=0) return
  const dx=u-x,dy=v-y
  p.strokeStyle='rgba(140,238,255,'+(rest+(1-rest)*(1-t))+')'
  p.lineWidth=1.15
  p.beginPath()
  p.moveTo(x,y)
  p.lineTo(x+t*dx,y+t*dy)
  p.stroke()
  if(t<1) light(p,x+t*dx,y+t*dy,11,Math.sin(t*PI))
}

function arc(p:Pen,x:number,y:number,start:number,end:number,color:string,width=1) {
  p.lineWidth=width
  p.beginPath()
  p.ellipse(0,0,x,y,0,start,end,end<start)
  p.strokeStyle=color
  p.stroke()
}

function sweep(p:Pen,x:number,y:number,part:number,color:string,width=1) {
  if(part<=0) return
  const t=1-(1-part)**1.5
  for(const start of [0,PI]) for(const sign of [1,-1]) {
    const end=start+t*sign*PI/2
    arc(p,x,y,start,end,color,width)
    if(part===1) continue
    const length=Math.min(t*PI/2,.18)
    const intensity=smooth(0,.19,part)*(1-smooth(.73,1,part))
    arc(p,x,y,end-sign*length,end,'rgba(155,253,255,'+intensity+')',1.8)
    const px=Math.cos(end)*x,py=Math.sin(end)*y
    p.save()
    p.translate(px,py)
    p.rotate(Math.atan2(y*Math.cos(end),-x*Math.sin(end)))
    p.scale(1,.35)
    light(p,0,0,width>1?30:13,intensity)
    p.restore()
    light(p,px,py,width>1?11:5,intensity)
  }
}

function port(p:Pen,x:number,y:number,node:Contact,selected:boolean,t:number) {
  const {angle:a,active,distance,radius}=node
  const start=arrival(a)
  const front=phase(t,start-.096,start+.078)
  if(!front) return
  const dx=Math.cos(a)*x,dy=Math.sin(a)*y
  const mult=Math.hypot(dx,dy)
  const end=distance-radius
  const emphasis=selected||active
  const x1=dx*.713,y1=dy*.713
  const hue=active?'#ffda93':'#94fffa'
  p.save()
  p.globalAlpha=smooth(0,.3,front)
  if(emphasis) {
    arc(p,x*.714,y*.714,a-.105,a+.105,hue,2.5)
    arc(p,x*.683,y*.683,a-.076,a+.076,hue,1.2)
  } else {
    arc(p,x*.693,y*.693,a-.048,a+.048,'#a1ecff92')
  }
  if(end>mult*.713) beam(p,x1,y1,dx*end/mult,dy*end/mult,front,emphasis?.92:.46)
  light(p,x1,y1,emphasis?12:6,emphasis?.85:.53)
  p.translate(x1,y1)
  p.rotate(a)
  p.beginPath()
  p.moveTo(-3.5,0)
  p.lineTo(1.7,-2.4)
  p.lineTo(1.7,2.4)
  p.fillStyle=emphasis?hue:'#b6f6ff'
  p.fill()
  p.restore()
}

export function trace(p:Pen,surface:Surface,t:number,hover:number) {
  const {width,height,contacts}=surface
  const x=width*.5,y=height*.5
  p.clearRect(-x-40,-y-40,width+80,height+80)
  if(!t) return
  p.lineCap='round'
  const strike=smooth(0,.07,t)*(1-smooth(.07,.33,t))
  light(p,0,0,45,strike*.85)
  light(p,0,0,9,strike)
  const length=smooth(.02,.245,t)
  const tail=smooth(.24,.57,t)
  for(const sign of [-1,1]) {
    const begin=sign*x*.714*tail
    beam(p,begin,0,sign*x*.714,0,length,0)
    light(p,sign*x*.714*length,0,16,strike)
  }
  const inside=phase(t,.12,.43)
  sweep(p,x*.423,y*.42,inside,'#8fd9ed65')
  sweep(p,x*.446,y*.449,phase(t,.16,.48),'#74caff47')
  sweep(p,x*.685,y*.682,phase(t,.208,.663),'#85ecff6e')
  sweep(p,x*.714,y*.714,phase(t,.187,.614),'#94f7ffba',1.2)
  sweep(p,x*.725,y*.727,phase(t,.235,.72),'#4ee6f142')
  sweep(p,x*.981,y*.977,phase(t,.29,.82),'#aef6ff66')
  // The limb ends at each control. Keep light out of the caption and icon.
  p.save()
  p.globalCompositeOperation='destination-out'
  p.fillStyle='#000'
  p.fillRect(-x*.33,y*.345,x*.66,y*.18)
  for(const {angle,distance,radius} of contacts) {
    const dx=Math.cos(angle)*x,dy=Math.sin(angle)*y
    const length=distance/Math.hypot(dx,dy)
    p.beginPath()
    p.ellipse(dx*length,dy*length,radius*1.18,radius*.97,0,0,TAU)
    p.fill()
  }
  p.restore()
  for(const [index,node] of contacts.entries()) port(p,x,y,node,index===hover,t)
  if(t>.56) {
    p.globalAlpha=smooth(.56,.89,t)
    for(const a of [0,TAU/2]) {
      arc(p,x*.983,y*.979,a-.124,a+.124,'#aafff7ab',1.6)
      arc(p,x*.433,y*.434,a-.238,a+.238,'#87ebffd9',1.3)
    }
    p.globalAlpha=1
  }
}
