import { PI, TAU, type Vec } from '../core/math.ts'
import { division, type ChartFrame } from '../explore/projection.ts'

type Pen=CanvasRenderingContext2D

function ring(p:Pen,r:number,t:number,tone:string) {
  p.strokeStyle=tone
  p.beginPath()
  p.ellipse(0,0,r,r*t,0,0,TAU)
  p.stroke()
}

function rose(p:Pen,r:number,{angle,t}:ChartFrame) {
  const detailed=r>106
  const n=detailed?72:36
  p.lineWidth=1
  for(let i=0;i<n;i++) {
    const a=angle+i*TAU/n,u=Math.sin(a),v=-Math.cos(a)*t
    const cardinal=i%(n/4)===0
    const len=cardinal?10:i%(n/12)?3:6
    p.strokeStyle=cardinal?'#9cf4f6':'#7bc5d275'
    p.beginPath()
    p.moveTo((r-len)*u,(r-len)*v)
    p.lineTo((r+1)*u,(r+1)*v)
    p.stroke()
    if(!cardinal) continue
    if(!i) {
      p.save()
      p.fillStyle='#efffff'
      p.translate(r*u,r*v)
      p.rotate(Math.atan2(u,-v))
      p.beginPath()
      p.moveTo(0,-4)
      p.lineTo(3.7,5)
      p.lineTo(0,3)
      p.lineTo(-3.7,5)
      p.fill()
      p.restore()
    }
  }
}

// Set letters above the returns. Keep each on its true ray but outside
// the selection, bearing and active position symbols.
export function directions(p:Pen,f:ChartFrame,r:number,unit:number,points:(Vec|null|undefined)[]) {
  const w=f.width/(2*unit),h=f.height/(2*unit)
  const symbols=points.flatMap(v=>{
    if(!v || !f.inside(v.y)) return []
    const [x,y]=f.project(v.x,v.y,v.z)
    return [{x:x/unit-w,y:y/unit-h}]
  })
  p.save()
  p.translate(f.width/2,f.height/2)
  p.scale(unit,unit)
  p.font='600 13px system-ui'
  p.textBaseline='middle'
  p.textAlign='center'
  p.strokeStyle='#041f30'
  p.lineWidth=3.25
  p.lineJoin='round'
  for(let i=0;i<4;i++) {
    const a=f.angle+i*PI/2,x=Math.sin(a),y=-Math.cos(a)*f.t
    const t=Math.hypot(x,y),u=x/t,v=y/t
    const edge=Math.min((w-10)/Math.abs(u),(h-12)/Math.abs(v))
    const start=r*t
    const stops=[start+16,edge,start-24,start-48,edge-25]
    const d=stops.find(s=>s>=26 && s<=edge && !symbols.some(b=>Math.hypot(b.x-u*s,b.y-v*s)<31))
    if(!d) continue
    const text='NESW'[i]
    p.fillStyle=i?'#c0e5ec':'#f2ffff'
    p.strokeText(text,d*u,d*v)
    p.fillText(text,d*u,d*v)
    symbols.push({x:d*u,y:d*v})
  }
  p.restore()
}

// Range and orientation only. The graticule uses no terrain or seed.
export function grid(p:Pen,frame:ChartFrame,unit:number) {
  const {width,height,zoom,t}=frame
  const w=width/unit,h=height/unit
  const meters=division(Math.min(width*.153,height*.202)/zoom)
  const interval=meters*zoom/unit
  p.clearRect(0,0,width,height)
  p.save()
  p.translate(width/2,height/2)
  p.scale(unit,unit)
  const span=Math.min(w-60,h-54)/2
  const r=Math.max(52,Math.min((w-54)/2,span/(.44+.56*t)))
  const glass=p.createRadialGradient(0,0,1,0,0,r*1.43)
  glass.addColorStop(0,'#13546dce')
  glass.addColorStop(.62,'#072b43d1')
  glass.addColorStop(1,'#021727ea')
  p.fillStyle=glass
  p.fillRect(-w/2,-h/2,w,h)
  const halo=p.createRadialGradient(0,0,r*.7,0,0,r*1.025)
  halo.addColorStop(0,'#77efff00')
  halo.addColorStop(.89,'#54e8ff1b')
  halo.addColorStop(.96,'#9dffff36')
  halo.addColorStop(1,'#75f6ff00')
  p.save()
  p.scale(1,t)
  p.fillStyle=halo
  p.beginPath()
  p.arc(0,0,r*1.025,0,TAU)
  p.fill()
  p.restore()
  p.lineWidth=.85
  const limit=Math.hypot(w/2,h/(2*t))
  for(let i=1;i*interval<limit && i<=18;i++) {
    ring(p,i*interval,t,i<=4?'#8fe2f847':'#8fe2f821')
  }
  for(let i=0;i<4;i++) {
    const a=frame.angle+i*PI/2
    const x=Math.sin(a),y=-Math.cos(a)*t
    p.setLineDash([2,5])
    p.beginPath()
    p.moveTo(11*x,11*y)
    p.lineTo((r-12)*x,(r-12)*y)
    p.strokeStyle=i?'#8bd3ee56':'#85f8ffb5'
    p.stroke()
  }
  p.setLineDash([])
  ring(p,r,t,'#84e8fb9b')
  ring(p,r+3,t,'#95e4f933')
  rose(p,r,frame)
  p.beginPath()
  for(let i=0;i<4;i++) {
    p.moveTo(3,0)
    p.lineTo(9,0)
    p.rotate(PI/2)
  }
  p.strokeStyle='#d0ffffa6'
  p.stroke()
  p.restore()
  return {meters,interval,r}
}
