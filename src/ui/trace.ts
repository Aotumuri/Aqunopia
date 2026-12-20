import { clamp, PI, smooth, TAU } from '../core/math.ts'
import { phase } from './sequence.ts'

type Pen=CanvasRenderingContext2D
export interface Contact {
  angle:number
  distance:number
  radius:number
  inner:boolean
  start:number
  wide:number
  high:number
  active:boolean
}
export interface Surface {
  width:number
  height:number
  origin:number
  contacts:Contact[]
  lens:{x:number,y:number,r:number}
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
  p.globalAlpha*=clamp(intensity)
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

const center=PI*.25
const reach=center-.024

// The retrieval lens is at (0,0). All angular values increase towards the top.
function arc(p:Pen,w:number,h:number,r:number,a:number,b:number,color:string,size=1) {
  p.beginPath()
  p.ellipse(0,0,w*r,h*r,0,a+PI,b+PI,b<a)
  p.lineWidth=size
  p.strokeStyle=color
  p.stroke()
}

function limb(p:Pen,s:Surface,r:number,t:number,color:string,size=1) {
  if(!t) return
  const w=s.width,h=s.height
  const span=reach*t
  arc(p,w,h,r,center-span,center+span,color,size)
  if(t===1) return
  for(const side of [-1,1]) {
    const a=center+side*span
    const intensity=smooth(0,.14,t)*(1-smooth(.85,1,t))
    const x=-Math.cos(a)*w*r,y=-Math.sin(a)*h*r
    p.save()
    p.globalAlpha=intensity
    arc(p,w,h,r,a-side*Math.min(span,.1),a,'#c1fffb',size+.72)
    p.translate(x,y)
    p.rotate(Math.atan2(-h*Math.cos(a),w*Math.sin(a)))
    p.scale(1,.31)
    light(p,0,0,size*25,.88)
    p.restore()
    light(p,x,y,size*8,intensity)
  }
}

// A curved band of glass catches the light over dark rock and white sand.
// Trace it directly between the two edges to keep their common origin.
function bridge(p:Pen,s:Surface,t:number) {
  if(!t) return
  const start=PI+center-reach*t,end=PI+center+reach*t
  p.save()
  p.scale(s.width,s.height)
  const glow=p.createRadialGradient(0,0,.746,0,0,.84)
  glow.addColorStop(0,'#5aedff6a')
  glow.addColorStop(.13,'#0072a741')
  glow.addColorStop(.29,'#00203677')
  glow.addColorStop(.68,'#0c4a667e')
  glow.addColorStop(.77,'#6bceef4c')
  glow.addColorStop(.98,'#00213569')
  glow.addColorStop(1,'#97fff875')
  p.beginPath()
  p.arc(0,0,.746,start,end)
  p.arc(0,0,.84,end,start,true)
  p.closePath()
  p.fillStyle=glow
  p.fill()
  p.restore()
}

// Join the returns with two short chamfers. At the end of a sweep the
// light locks here. An immediate release is visible on a closing gesture.
function joins(p:Pen,s:Surface,t:number,opening:boolean) {
  const u=phase(t,.753,1)
  if(!u) return
  const flash=Math.max(Math.sin(u*PI),opening?0:.78*smooth(.83,1,t))
  for(const side of [-1,1]) {
    const a=center+side*reach
    const x=-s.width*Math.cos(a),y=-s.height*Math.sin(a)
    const end=.746+.094*u
    const offset=side*3*Math.sin(u*PI)
    p.save()
    p.translate(x*.746,y*.746)
    p.rotate(Math.atan2(y,x))
    const length=Math.hypot(x,y)*(end-.746)
    p.beginPath()
    for(let i=0;i<=12;i++) p.lineTo(length*i/12,side*3*Math.sin(u*PI*i/12))
    p.strokeStyle='rgba(170,246,255,'+(.38+.61*flash)+')'
    p.lineWidth=.94+1.18*flash
    p.stroke()
    light(p,length,offset,13,flash)
    p.translate(length,offset)
    p.scale(1,.16)
    light(p,0,0,35,flash)
    p.restore()
  }
}

// A primary branch reaches outward. The inner returns read in the other
// direction, so that each icon rests on its own side of the same band.
function contact(p:Pen,s:Surface,c:Contact,t:number,selected:boolean) {
  const {width:w,height:h}=s
  const {start,active,angle:a,distance,radius,inner}=c
  const front=phase(t,start-.049,start+.046)
  if(!front) return
  const ux=-w*Math.cos(a),uy=-h*Math.sin(a)
  const scale=Math.hypot(ux,uy)
  const r=inner?.746:.84
  const x=ux*r,y=uy*r
  const end=(distance+(inner?radius:-radius))/scale
  const hue=active?'#ffda93':selected?'#98fff3':'#aff5fe'
  const strong=selected||active
  p.save()
  p.globalAlpha=smooth(0,.27,front)
  const spread=strong?.048:.0195
  arc(p,w,h,r,a-spread,a+spread,hue,strong?2.7:1.7)
  if(strong) arc(p,w,h,inner?r+.022:r-.022,a-.032,a+.032,hue,1.1)
  if(inner?r>end:r<end) beam(p,x,y,ux*end,uy*end,front,strong?.82:.51)
  light(p,x,y,strong?14:7,strong?.87:.63)
  p.translate(x,y)
  p.rotate(Math.atan2(uy,ux)+(inner?PI:0))
  p.beginPath()
  p.moveTo(-2,-2.8)
  p.lineTo(3.7,0)
  p.lineTo(-2,2.8)
  p.fillStyle=hue
  p.fill()
  p.restore()
}

function clearMarks(p:Pen,s:Surface) {
  p.save()
  p.globalCompositeOperation='destination-out'
  p.fillStyle='black'
  const {x,y,r}=s.lens
  p.beginPath()
  p.arc(x,y,r,0,TAU)
  p.fill()
  for(const {angle:a,distance,wide,high} of s.contacts) {
    const dx=-Math.cos(a)*s.width,dy=-Math.sin(a)*s.height
    const ratio=distance/Math.hypot(dx,dy)
    p.beginPath()
    p.ellipse(dx*ratio,dy*ratio,wide,high,0,0,TAU)
    p.fill()
  }
  p.restore()
}

// The rising head and the dimmer tail share the same path. When the
// exposure reverses they meet again on the physical rim of the control.
function ignite(p:Pen,s:Surface,t:number,opening:boolean) {
  if(t>=.625) return
  const x=-Math.cos(center)*s.width,y=-Math.sin(center)*s.height
  // Paint a lit rim on the input frame, before the next animation callback.
  const rim=(s.origin+3)/Math.hypot(x,y)
  const rise=smooth(0,.05,t)
  const strike=1-smooth(.085,.32,t)
  const ray=smooth(.013,.286,t)
  const tail=smooth(.259,.625,t)
  const front=rim+(.84-rim)*ray
  const wake=rim+(.84-rim)*tail
  p.save()
  p.globalAlpha=(1-tail)*(opening?.81+.19*rise:rise)
  light(p,x*rim,y*rim,40,strike)
  light(p,x*rim,y*rim,12,strike)
  beam(p,x*wake,y*wake,x*front,y*front,1,.87)
  light(p,x*front,y*front,19,1)
  p.translate(x*front,y*front)
  p.rotate(Math.atan2(y,x))
  p.scale(1,.16)
  light(p,0,0,47,.91)
  p.restore()
}

export function trace(p:Pen,s:Surface,t:number,opening:boolean,hover:number) {
  const {width:w,height:h}=s
  p.clearRect(-w-64,-h-64,w+128,h+128)
  if(!t) return ignite(p,s,t,opening)
  p.lineCap='round'
  bridge(p,s,phase(t,.208,.565))
  limb(p,s,.493,phase(t,.152,.535),'#7eeaff8e')
  limb(p,s,.512,phase(t,.167,.52),'#85eafa51')
  limb(p,s,.746,phase(t,.209,.545),'#9eeeffb8',1.34)
  limb(p,s,.77,phase(t,.24,.619),'#5bcaf86f')
  limb(p,s,.815,phase(t,.26,.645),'#9efbffa9')
  limb(p,s,.84,phase(t,.306,.631),'#a2fdffdb',1.4)
  limb(p,s,1.04,phase(t,.38,.82),'#bcecff80')
  for(const [i,node] of s.contacts.entries()) contact(p,s,node,t,i===hover)
  clearMarks(p,s)
  joins(p,s,t,opening)
  ignite(p,s,t,opening)
}
