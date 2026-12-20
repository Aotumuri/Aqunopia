import { heading, PI, smooth, TAU, type Vec } from '../core/math.ts'
import { degree } from './scales.ts'
import { light } from './trace.ts'

type Pen=CanvasRenderingContext2D
type Reading=ReturnType<typeof flowReading>
const tilt=.72

// Bearings use the horizontal plane. A vertical flow has no azimuth.
// Suppress a course when the displayed horizontal rate rounds to zero.
export function flowReading(velocity:Vec,yaw:number) {
  const speed=Math.hypot(velocity.x,velocity.z).toFixed(2)
  const angle=speed==='0.00'?null:heading(velocity)
  return {yaw,angle,speed,current:angle===null?'—':degree(angle),view:degree(yaw)}
}

function ring(p:Pen,r:number,y:number,t:number,color:string,width=1) {
  if(t<=0) return
  p.strokeStyle=color
  p.lineWidth=width
  p.beginPath()
  p.ellipse(0,y,r,tilt*r,0,-PI*.5-PI*t,-PI*.5+PI*t)
  p.stroke()
}

function edge(p:Pen,u:number) {
  const lower=17*u
  const start=PI*.5-PI*u*.5,end=PI-start
  const bevel=p.createLinearGradient(-129,0,129,8)
  for(const [stop,c] of [[0,'#6ff6ffb5'],[.08,'#327dae67'],[.43,'#0d69883d'],
    [.72,'#149acc61'],[.95,'#4389a9a3'],[1,'#b4f9ffcc']] as const) bevel.addColorStop(stop,c)
  p.beginPath()
  p.ellipse(0,0,130,130*tilt,0,start,end)
  p.ellipse(0,lower,130,130*tilt,0,end,start,true)
  p.fillStyle=bevel
  p.fill()
  p.strokeStyle='#a4f2ff8a'
  p.lineWidth=.87
  p.stroke()
  for(const f of [.19,.77]) ring(p,130,lower*f,u,'#6ef1fb39')
  const color=p.createRadialGradient(0,-16,4,0,0,130)
  color.addColorStop(0,'#0d56697d')
  color.addColorStop(.58,'#08334abb')
  color.addColorStop(.94,'#188ab263')
  color.addColorStop(1,'#95e1ff7f')
  p.save()
  p.scale(1,tilt)
  p.beginPath()
  p.arc(0,0,130,0,TAU)
  p.fillStyle=color
  p.globalAlpha=.75*u
  p.fill()
  p.restore()
}

function scale(p:Pen,u:number) {
  for(const r of [37,74,110]) ring(p,r,0,u,'#8ecff048')
  ring(p,130,0,u,'#b4fcffd7',1.5)
  ring(p,114,0,u,'#77d2efba',.77)
  for(let i=-36;i<36;i++) {
    const a=PI*i/36
    if(Math.abs(i)>36*u) continue
    const x=Math.sin(a),y=-Math.cos(a)*tilt
    const major=i%6===0
    const r=major?114:i%3===0?119:123
    p.strokeStyle=major?'#bffeff':'#8beeff8a'
    p.lineWidth=major?1.64:.96
    p.beginPath()
    p.moveTo(x*r,y*r)
    p.lineTo(x*129,y*129)
    p.stroke()
  }
}

// The luminous fin points down-current. The separate warm diamond
// projects the view heading onto the rim even when the two agree.
function vectors(p:Pen,{angle,yaw}:Reading,t:number) {
  const run=smooth(.28,.81,t)
  p.save()
  p.scale(1,tilt)
  if(angle!==null && run>0) {
    p.save()
    p.rotate(angle)
    const wash=p.createLinearGradient(0,86,0,-94)
    wash.addColorStop(0,'#068dcc00')
    wash.addColorStop(.52,'#26ceff76')
    wash.addColorStop(1,'#adfffe')
    p.strokeStyle=wash
    for(let i=-3;i<=3;i++) {
      p.beginPath()
      p.moveTo(i*8,91*run)
      p.bezierCurveTo(i*4,32,i*2,-31*run,i*.89,-78*run)
      p.lineWidth=i===0?2.5:1.23
      p.stroke()
    }
    p.fillStyle='#81fffc'
    p.beginPath()
    p.moveTo(0,-101*run)
    p.lineTo(12,-71*run)
    p.lineTo(0,-78*run)
    p.lineTo(-12,-71*run)
    p.closePath()
    p.fill()
    p.fillStyle='#e0ffff'
    p.beginPath()
    p.moveTo(0,-101*run)
    p.lineTo(0,-78*run)
    p.lineTo(-12,-71*run)
    p.fill()
    light(p,0,-94*run,19,.4+.58*Math.sin(PI*run))
    p.restore()
  }
  p.rotate(yaw)
  p.strokeStyle='#ffe0a5'
  p.lineWidth=1.5
  p.beginPath()
  p.moveTo(0,-14)
  p.lineTo(0,-14-103*run)
  p.setLineDash([4,5])
  p.stroke()
  p.setLineDash([])
  p.translate(0,-122*run)
  p.beginPath()
  p.moveTo(0,-11)
  p.lineTo(6,0)
  p.lineTo(0,9)
  p.lineTo(-6,0)
  p.closePath()
  p.fillStyle='#573d27'
  p.fill()
  p.stroke()
  p.restore()
}

// One projected, north-up compass. The sea clock pauses with the sheet,
// so its last exposure is also the stable reading. No independent timer.
export function compass(canvas:HTMLCanvasElement,sample:Reading) {
  canvas.width=640
  canvas.height=528
  const p=canvas.getContext('2d')!
  p.setTransform(2,0,0,2,320,248)
  return (t:number)=>{
    p.clearRect(-160,-124,320,264)
    const u=smooth(.17,.64,t)
    if(!u) return
    edge(p,u)
    scale(p,smooth(.24,.75,t))
    p.save()
    p.globalAlpha=smooth(.31,.52,t)
    vectors(p,sample,t)
    p.restore()
    ring(p,11,0,u,'#98ebffb3',1.5)
    light(p,0,0,13,.93)
  }
}
