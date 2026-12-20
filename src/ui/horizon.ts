import { PI, TAU, radians, wrap } from '../core/math.ts'
import { cardinal } from './scales.ts'

// The near half of a sphere, viewed from the current heading and elevation.
// The brighter great circle is level, regardless of the direction of travel.
export function project(yaw:number,pitch:number,longitude:number,latitude:number) {
  const lon=longitude-yaw
  const cos=Math.cos(latitude), up=Math.sin(latitude), front=Math.cos(lon)*cos
  return {x:Math.sin(lon)*cos,y:front*Math.sin(pitch)-up*Math.cos(pitch),
    z:up*Math.sin(pitch)+front*Math.cos(pitch)}
}

export function horizon(canvas:HTMLCanvasElement,yaw:number,pitch:number) {
  const p=canvas.getContext('2d')!
  p.setTransform(canvas.width/200,0,0,canvas.height/200,canvas.width*.5,canvas.height*.5)
  p.clearRect(-100,-100,200,200)
  const glow=p.createRadialGradient(-13,-21,1,0,0,88)
  glow.addColorStop(0,'#004674b5')
  glow.addColorStop(.5,'#075c8c9f')
  glow.addColorStop(.82,'#138ec685')
  glow.addColorStop(.94,'#87f6ffa3')
  glow.addColorStop(.96,'#8defff54')
  glow.addColorStop(1,'#b0fbff00')
  p.fillStyle=glow
  p.fillRect(-90,-90,180,180)
  function contour(lon:number|null,lat:number|null) {
    p.strokeStyle=lat===0?'#a4fff1':lon===0?'#a8eeffbd':'#8ceeff64'
    p.lineWidth=lat===0?1.8:1
    p.beginPath()
    let drawing=false
    for(let i=-30;i<=30;i++) {
      const a=project(yaw,pitch,lon??i*PI/30,lat??i*PI/60)
      if(a.z<0){drawing=false;continue}
      if(drawing) p.lineTo(a.x*84,a.y*84)
      else p.moveTo(a.x*84,a.y*84)
      drawing=true
    }
    p.stroke()
  }
  for(let i=0;i<16;i++) contour(i*TAU/16,null)
  for(let i=-3;i<=3;i++) contour(null,i*PI/8)
  p.textAlign='center'
  p.font='600 19px system-ui'
  p.shadowColor='#001624'
  p.shadowBlur=4
  for(let i=-3;i<5;i++) {
    const a=project(yaw,pitch,i*45*radians,0)
    if(a.z<.42) continue
    p.fillStyle=i===0?'#ffdb98':'#dcffff'
    p.fillText(cardinal[wrap(i,8)],a.x*80,a.y*79-7)
  }
  p.shadowBlur=0
  p.lineWidth=1.2
  p.strokeStyle='#99f7ffe8'
  p.beginPath()
  p.arc(0,0,84,0,TAU)
  p.stroke()
  p.strokeStyle='#ffffff'
  p.lineWidth=2
  p.beginPath()
  p.moveTo(-21,0)
  p.lineTo(-7,0)
  p.lineTo(0,4)
  p.lineTo(7,0)
  p.lineTo(21,0)
  p.stroke()
}
