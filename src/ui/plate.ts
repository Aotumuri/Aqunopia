import { smooth } from '../core/math.ts'
import { beam, light } from './trace.ts'

type Pen=CanvasRenderingContext2D
export const halo=20
export interface Plate {
  width:number
  height:number
  head:number
}

// Start at the optical axis. Split at the two side contacts and return
// along four shoulders. The stops match the opening in the header.
export function aperture(t:number) { return smooth(.145,.645,t) }

function outline(w:number,h:number) {
  const p=new Path2D()
  p.moveTo(0,0)
  p.lineTo(w-31,0)
  p.lineTo(w-20,10)
  p.lineTo(w-5,10)
  p.quadraticCurveTo(w,10,w,15)
  p.lineTo(w,h-24)
  p.lineTo(w-24,h)
  p.lineTo(35,h)
  p.lineTo(24,h-6)
  p.lineTo(10,h-6)
  p.lineTo(0,h-16)
  p.closePath()
  return p
}

function glass(p:Pen,frame:Plate,t:number,leaving:boolean) {
  const {width:w,height:h,head}=frame
  const half=h*.5
  const open=aperture(t)
  const cut=outline(w,h)
  const face=p.createLinearGradient(0,0,w*.34,h)
  face.addColorStop(0,'#0c465eea')
  face.addColorStop(.17,'#052e43de')
  face.addColorStop(.59,'#021d30e9')
  face.addColorStop(1,'#04182ceb')
  p.save()
  p.beginPath()
  p.rect(-1,half*(1-open)-1,w+2,h*open+2)
  p.clip()
  p.globalAlpha=leaving?.32:1
  p.fillStyle=face
  p.fill(cut)
  p.clip(cut)
  const returnLight=p.createLinearGradient(0,0,w,0)
  returnLight.addColorStop(0,'#63daef59')
  returnLight.addColorStop(.005,'#1c9fce30')
  returnLight.addColorStop(.03,'#219ab512')
  returnLight.addColorStop(.29,'#2290b300')
  returnLight.addColorStop(.97,'#10b9d200')
  returnLight.addColorStop(.997,'#57d7ff10')
  returnLight.addColorStop(1,'#ade8ff65')
  p.fillStyle=returnLight
  p.fill(cut)
  const shine=p.createRadialGradient(w*.23,0,0,w*.23,0,w*.46)
  shine.addColorStop(0,'#55f6ff28')
  shine.addColorStop(1,'#09627800')
  p.fillStyle=shine
  p.fillRect(0,0,w,h)
  p.globalAlpha=1
  p.strokeStyle='#a1faff4d'
  p.lineWidth=2
  p.stroke(cut)
  p.fillStyle='#b9faff43'
  p.fillRect(7,head+4,1,h-head-28)
  p.fillRect(w-7,26,1,h-57)
  p.fillStyle='#89effcdf'
  p.fillRect(7,head,1.5,24)
  p.fillRect(0,head-6,2,48)
  p.fillRect(w-2,h-49,2,26)
  p.restore()
}

function contact(p:Pen,w:number,h:number,t:number) {
  const f=aperture(t)
  const strength=smooth(0,.075,t)*(1-smooth(.64,.91,t))
  const span=smooth(.54,.85,t)
  const cx=w*.5,cy=h*.5
  if(!strength) return
  p.save()
  p.globalAlpha=strength
  for(const col of [-1,1]) {
    const side=cx+(cx-1)*col
    beam(p,cx,cy,side,cy,smooth(0,.185,t),0)
    for(const row of [-1,1]) {
      const edge=cy+row*(cy-1)
      const top=cy+row*(cy-1)*f
      const inset=side-col*(row===col?22:8)
      beam(p,side,cy,side,edge,f,.25)
      if(f && f<1) {
        light(p,side,top,21,.9)
        const ray=p.createLinearGradient(side,0,cx,0)
        ray.addColorStop(0,'#adfff8fa')
        ray.addColorStop(1,'#71d9ff2b')
        p.fillStyle=ray
        p.fillRect(side,top,col*-cx,1)
      }
      if(span>0) beam(p,inset,edge,cx,edge,span,.06)
    }
  }
  p.restore()
}

export function plate(p:Pen,frame:Plate,t:number,leaving:boolean) {
  const {width:w,height:h}=frame
  p.clearRect(-halo,-halo,w+2*halo,h+2*halo)
  if(!t && leaving) return
  p.save()
  p.lineCap='round'
  if(aperture(t)>0) glass(p,frame,t,leaving)
  if(leaving && t>.65) {
    const release=smooth(.65,.98,t)
    for(const x of [1,w-1]) {
      light(p,x,h*.5,18,.87*release)
      beam(p,x,h*.5,x,h*.5-32*release,1,.72*release)
      beam(p,x,h*.5,x,h*.5+32*release,1,.72*release)
    }
  }
  if(t<1) {
    contact(p,w,h,t)
    const rise=smooth(0,.035,t)
    const strike=(leaving?rise:.8+.2*rise)*(1-smooth(.08,.26,t))
    light(p,w*.5,h*.5,48,strike)
    light(p,w*.5,h*.5,10,strike)
  }
  p.restore()
}
