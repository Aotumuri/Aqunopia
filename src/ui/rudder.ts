import { PI, TAU } from '../core/math.ts'
import { el } from './dom.ts'
import { reach, type TouchSwim } from './touch.ts'

type Pen=CanvasRenderingContext2D
interface Mark { x:number, y:number, angle:number, amount:number, lift:boolean }

function stroke(p:Pen,x:number,y:number,b:number,h:number) {
  p.beginPath()
  p.moveTo(x,y)
  p.lineTo(b,h)
  p.stroke()
}

// Each scale is local to the finger. The two parallel quarter scales
// distinguish ascent from swimming towards the top of the screen.
function scale(p:Pen,lift:boolean,t:number) {
  p.lineWidth=1
  p.strokeStyle='#cbfaff9c'
  if(lift) {
    for(const side of [-1,1]) {
      const x=side*17
      stroke(p,x,-reach*t,x,reach*t)
      for(let i=-4;i<=4;i++) if(Math.abs(i)<=t*4) {
        const h=i*reach/4
        stroke(p,x,h,x+side*(i%2?3:7),h)
      }
    }
    return
  }
  for(let i=0;i<4;i++) {
    p.rotate(PI/2)
    p.beginPath()
    p.arc(0,0,reach,-.66*t,.66*t)
    p.stroke()
    stroke(p,0,-reach+3,0,-reach-5*t)
  }
}

function train(p:Pen,{angle,amount,lift}:Mark,t:number) {
  const ray=(7+(reach-7)*amount)*t
  const light=lift?'#ffe0a2':'#8cfff0'
  p.rotate(angle)
  p.strokeStyle=light
  p.lineWidth=1.5
  stroke(p,0,0,ray,0)
  p.lineWidth=2
  p.beginPath()
  if(lift) {
    p.moveTo(ray-6,-12)
    p.lineTo(ray,0)
    p.lineTo(ray-6,12)
  } else {
    p.arc(0,0,reach,-.26*t,.26*t)
  }
  p.stroke()
  p.shadowColor=light
  p.shadowBlur=6
  p.fillStyle=light
  p.beginPath()
  p.arc(0,0,2.3,0,TAU)
  p.fill()
  p.fillStyle='#efffff'
  p.beginPath()
  p.moveTo(ray+4,0)
  p.lineTo(ray-3,4)
  p.lineTo(ray-1,0)
  p.lineTo(ray-3,-4)
  p.fill()
}

const radius=74

export class Rudder {
  private glass=el('canvas')
  private mark?:Mark
  private frame=0
  private time=0
  private active=false
  private phase=0
  private calm=matchMedia('(prefers-reduced-motion: reduce)')

  constructor(hud:HTMLElement) {
    const g=this.glass
    g.hidden=true
    g.id='rudder'
    g.setAttribute('aria-hidden','true')
    g.style.width=g.style.height=2*radius+'px'
    hud.prepend(g)
  }
  point(touch:TouchSwim) {
    const {x,y,z}=touch.thrust
    const amount=Math.hypot(x,y,z)
    if(!amount && !this.active) return
    if(amount) {
      const angle=Math.atan2(-z-y,x), lift=touch.vertical
      const m=this.mark
      if(this.active && m && m.angle===angle && m.amount===amount && m.lift===lift &&
        m.x===touch.origin.x && m.y===touch.origin.y) return
      this.mark={...touch.origin,angle,amount,lift}
    }
    this.active=!!amount
    if(this.mark && !this.frame) {
      this.time=performance.now()
      this.frame=requestAnimationFrame(this.draw)
    }
  }
  clear() {
    cancelAnimationFrame(this.frame)
    this.frame=this.phase=0
    this.mark=undefined
    this.glass.hidden=true
  }
  private draw=(now:number)=>{
    this.frame=0
    if(!this.mark) return
    const step=this.calm.matches?1:Math.max(0,(now-this.time)/76)
    this.time=now
    this.phase=this.active?Math.min(1,Math.max(.19,this.phase+step)):Math.max(0,this.phase-step)
    if(!this.phase) return this.clear()
    if(!this.active || this.phase<1) this.frame=requestAnimationFrame(this.draw)
    const g=this.glass
    const size=Math.round(2*radius*Math.min(2,devicePixelRatio))
    if(g.width!==size) g.width=g.height=size
    g.style.left=this.mark.x-radius+'px'
    g.style.top=this.mark.y-radius+'px'
    g.hidden=false
    const p=g.getContext('2d')
    if(!p) return
    p.save()
    p.clearRect(0,0,size,size)
    const d=size/(2*radius)
    p.setTransform(d,0,0,d,size/2,size/2)
    const field=p.createRadialGradient(0,0,0,0,0,radius)
    field.addColorStop(0,'#001827ad')
    field.addColorStop(.71,'#082d4794')
    field.addColorStop(1,'#061a2b00')
    p.fillStyle=field
    p.globalAlpha=this.phase
    p.fillRect(-radius,-radius,radius*2,radius*2)
    p.globalAlpha=.54+.46*this.phase
    scale(p,this.mark.lift,this.phase)
    train(p,this.mark,this.phase)
    p.restore()
  }
}
