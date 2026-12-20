import { radians, wrap } from '../core/math.ts'
import { at } from './dom.ts'
import { azimuth, cardinal, courseMark, cruiseFraction } from './scales.ts'

type Pen = CanvasRenderingContext2D
const ink={
  day:{soft:'#b9f1fc',fine:'#d7f7ff',light:'#f8ffff',lit:'#80ffe9',goal:'#ffd88e'},
  night:{soft:'#87becd',fine:'#a0d4e4',light:'#bfe9ed',lit:'#6be3d4',goal:'#ecc27e'},
}
type Ink = typeof ink.day

function line(pen:Pen,x:number,y:number,ex:number,ey:number) {
  pen.beginPath()
  pen.moveTo(x,y)
  pen.lineTo(ex,ey)
  pen.stroke()
}

function compass(pen:Pen,width:number,c:Ink,yaw:number,goal:number|null) {
  const centre=width/2
  const degrees=yaw/radians, middle=Math.round(degrees/5)*5
  pen.textAlign='center'
  pen.font='600 12px system-ui'
  pen.strokeStyle=c.fine
  pen.fillStyle=c.light
  pen.lineWidth=1
  pen.beginPath()
  for(let i=-16;i<=16;i++){
    const {x,sag}=azimuth(i/16,width)
    pen.lineTo(x,24+sag)
  }
  pen.globalAlpha=.45
  pen.stroke()
  for(let i=middle-60;i<=middle+60;i+=5) {
    const rel=(i-degrees)*radians
    if(Math.abs(rel)>1) continue
    const {x,sag}=azimuth(rel,width), y=24+sag
    const major=i%15===0
    if(width<238 && !major) continue
    pen.globalAlpha=Math.min(1,(1-Math.abs(rel))*7)*(major?1:.72)
    pen.lineWidth=i%45===0?1.8:1
    line(pen,x,y,x+rel*(major?1.8:1),y-(major?9:4))
    if(i%45===0) pen.fillText(cardinal[wrap(i/45,8)],x,y-14)
  }
  pen.globalAlpha=1
  pen.fillStyle=c.lit
  pen.beginPath()
  pen.moveTo(centre,34)
  pen.lineTo(centre+4.8,42)
  pen.lineTo(centre,40.5)
  pen.lineTo(centre-4.8,42)
  pen.fill()
  if(goal!==null) destination(pen,c,courseMark(yaw,goal,width))
}

function destination(pen:Pen,c:Ink,{x,sag,side}:ReturnType<typeof courseMark>) {
  const y=21+sag
  pen.save()
  pen.translate(x,y)
  pen.fillStyle=c.goal
  pen.strokeStyle='#0a2331'
  pen.lineWidth=1
  pen.beginPath()
  if(side) {
    pen.moveTo(side*4,0)
    pen.lineTo(-side*3,-5)
    pen.lineTo(-side*3,5)
  } else {
    pen.moveTo(0,-5)
    pen.lineTo(4,0)
    pen.lineTo(0,5)
    pen.lineTo(-4,0)
  }
  pen.closePath()
  pen.fill()
  pen.stroke()
  pen.restore()
}

function sounder(pen:Pen,width:number,height:number,c:Ink,depth:number) {
  const centre=height/2
  const scale=height/11.6
  const x=(y:number)=>width-17+6*((y-centre)/centre)**2
  pen.font='500 11px system-ui'
  pen.textAlign='right'
  pen.textBaseline='middle'
  pen.fillStyle=c.fine
  pen.strokeStyle=c.soft
  pen.beginPath()
  for(let i=0;i<=height;i+=2) if(i>=centre-depth*scale) pen.lineTo(x(i),i)
  pen.globalAlpha=.43
  pen.stroke()
  const base=Math.round(depth*2)
  for(let i=Math.max(base-12,0);i<=base+12;i++) {
    const dy=(i*.5-depth)*scale, y=centre+dy
    if(Math.abs(dy)>centre) continue
    const major=i%10===0
    pen.globalAlpha=Math.min(1,(centre-Math.abs(dy))/12)*(major?1:i%2?.56:.85)
    line(pen,x(y),y,x(y)-(major?12:i%2?4:7),y)
    if(major) pen.fillText(String(i/2),x(y)-16,y,Math.max(22,width-35))
  }
  pen.globalAlpha=1
  pen.fillStyle=c.lit
  pen.beginPath()
  pen.moveTo(x(centre)-1,centre)
  pen.lineTo(x(centre)+7,centre-4)
  pen.lineTo(x(centre)+7,centre+4)
  pen.fill()
  pen.fillRect(x(centre)+6,centre-1,10,2)
}

function throttle(pen:Pen,width:number,height:number,c:Ink,speed:number) {
  const level=cruiseFraction(speed)
  const x=(p:number)=>4+(width-8)*p
  const y=(p:number)=>height-5-(height-8)*4*p*(1-p)
  for(let i=0;i<25;i++){
    const t=i/24
    pen.strokeStyle=t<=level?c.lit:c.fine
    pen.lineWidth=1.5
    pen.globalAlpha=t<=level?.94:.5
    line(pen,x(t),y(t)+3,x(t),y(t)+(i%6?6:10))
  }
  for(const end of [1,level]) {
    pen.strokeStyle=end===1?c.fine:c.lit
    pen.lineWidth=end===1?1:2
    pen.globalAlpha=end===1?.47:1
    pen.beginPath()
    pen.moveTo(x(0),y(0))
    pen.quadraticCurveTo(x(end/2),y(0)-2*end*(height-8),x(end),y(end))
    pen.stroke()
  }
  pen.globalAlpha=1
  pen.fillStyle=c.light
  pen.beginPath()
  pen.arc(x(level),y(level),2.7,0,Math.PI*2)
  pen.fill()
}

class Plate {
  canvas: HTMLCanvasElement
  private pen: Pen
  private width=0
  private height=0
  private ratio=0
  constructor(id:string) {
    this.canvas=at<HTMLCanvasElement>(id)
    this.pen=this.canvas.getContext('2d')!
  }
  resize(width:number,height:number) {
    this.width=width
    this.height=height
    this.ratio=0
  }
  paint(dirty:boolean,draw:(pen:Pen,w:number,h:number)=>void) {
    const dpr=Math.min(3,window.devicePixelRatio), {width,height,canvas,pen}=this
    if(!width || !height || (!dirty && dpr===this.ratio)) return
    if(dpr!==this.ratio) {
      this.ratio=dpr
      canvas.width=Math.round(width*dpr)
      canvas.height=Math.round(height*dpr)
      pen.setTransform(canvas.width/width,0,0,canvas.height/height,0,0)
    }
    pen.clearRect(0,0,width,height)
    pen.save()
    draw(pen,width,height)
    pen.restore()
  }
}

// Only paint changed quantities. An observer also sizes the scales when the
// simulation is stopped, including after a hidden view has been restored.
export class Instruments {
  private bearing=new Plate('#dial')
  private bathymeter=new Plate('#bathymeter')
  private gauge=new Plate('#gauge')
  private last={yaw:NaN,goal:null as number|null,depth:0,speed:0,night:false}
  constructor(){
    const scales=[this.bearing,this.bathymeter,this.gauge]
    const observer=new ResizeObserver(entries=>{
      for(const {target,contentRect} of entries) {
        scales.find(s=>s.canvas===target)?.resize(contentRect.width,contentRect.height)
      }
      const {yaw,goal,depth,speed,night}=this.last
      if(Number.isFinite(yaw)) this.draw(yaw,goal,depth,speed,night)
    })
    for(const scale of scales) observer.observe(scale.canvas)
  }
  draw(yaw:number,goal:number|null,depth:number,speed:number,night:boolean){
    const c=night?ink.night:ink.day, last=this.last, reset=night!==last.night
    this.bearing.paint(reset||yaw!==last.yaw||goal!==last.goal,(p,w)=>compass(p,w,c,yaw,goal))
    this.bathymeter.paint(reset||depth!==last.depth,(p,w,h)=>sounder(p,w,h,c,depth))
    this.gauge.paint(reset||speed!==last.speed,(p,w,h)=>throttle(p,w,h,c,speed))
    this.last={yaw,goal,depth,speed,night}
  }
}
