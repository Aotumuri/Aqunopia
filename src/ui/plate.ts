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
const open=.645
export function aperture(t:number) { return smooth(.145,open,t) }

// Mask strength includes its feather. Even the outermost faint stroke
// must follow the shortest face at the shoulders during propagation.
export function readingLight(height:number,t:number) {
  const inside=Math.max(0,height*.5-bevel-2)
  const extent=inside*aperture(t-.022)+(bevel+18)*smooth(open,.82,t)
  return {extent,title:128*smooth(open,.92,t)-14}
}

// The lit front, bevel and side contact meet at the same points at
// every phase, including a reversal on a short landscape screen.
const bevel=22,corner=16,sag=7
function camber(w:number,h:number,f:number) {
  return sag*f+Math.min(31,w*.047,h*.105)*Math.sin(f*Math.PI)
}

function outline(w:number,h:number,f:number) {
  const p=new Path2D(),cy=h*.5
  const side=(cy-bevel)*f,edge=(cy-sag)*f
  const bow=camber(w,h,f)
  p.moveTo(0,cy-side)
  p.lineTo(corner,cy-edge)
  p.quadraticCurveTo(w*.5,cy-edge-2*bow,w-corner,cy-edge)
  p.lineTo(w,cy-side)
  p.lineTo(w,cy+side)
  p.lineTo(w-corner,cy+edge)
  p.quadraticCurveTo(w*.5,cy+edge+2*bow,corner,cy+edge)
  p.lineTo(0,cy+side)
  p.closePath()
  return p
}

// Light also runs through the curved edge of the glass. The remote lip
// comes into register with the front reading plane at the two shoulders.
// Neither lip changes hit geometry or requires copying a frame of the sea.
function rim(p:Pen,w:number,h:number,t:number,leaving:boolean) {
  const reach=aperture(t)
  if(!reach) return
  const cy=h*.5
  const depth=1-smooth(.18,.83,t)
  const bow=7+4*depth
  const radius=Math.min(22,h*.115)
  const length=cy-14
  const point=reach*(cy-bevel)
  const strength=smooth(.09,.27,t)
  for(const side of [-1,1]) {
    p.save()
    p.translate(side<0?0:w,cy)
    p.scale(-side,1)
    p.globalAlpha=strength*(leaving?.73:1)
    const shell=new Path2D()
    shell.moveTo(radius+9,-length)
    shell.lineTo(2,-length+radius*.47)
    shell.bezierCurveTo(-bow*1.45,-length*.58,-bow*1.45,length*.58,2,length-radius*.47)
    shell.lineTo(radius+9,length)
    shell.lineTo(9,length-radius)
    shell.lineTo(9,-length+radius)
    shell.closePath()
    p.beginPath()
    p.rect(-19,-point,60,2*point)
    p.clip()
    const glass=p.createLinearGradient(-bow,0,5,0)
    glass.addColorStop(0,'#67e8ec77')
    glass.addColorStop(.12,'#06496599')
    glass.addColorStop(.55,'#07334b9c')
    glass.addColorStop(1,'#3b9ace54')
    p.fillStyle=glass
    p.fill(shell)
    const rim=p.createLinearGradient(0,-length,0,length)
    rim.addColorStop(0,'#6ac7fd2b')
    rim.addColorStop(.16,'#9cffffb6')
    rim.addColorStop(.38,'#89dafa38')
    rim.addColorStop(.52,'#64efffaf')
    rim.addColorStop(.72,'#95faff36')
    rim.addColorStop(1,'#4ee8e5bb')
    p.strokeStyle=rim
    p.lineWidth=.97
    p.stroke(shell)
    p.restore()
  }
}

// A line focus on each side bends a short path of light back to the sea.
function reflection(p:Pen,w:number,h:number,t:number) {
  const position=smooth(.15,.77,t)
  if(!position) return
  const spread=Math.sin(position*Math.PI)
  const power=.34+.51*spread
  const cy=h*.5
  for(const side of [-1,1]) {
    p.save()
    p.translate(side<0?0:w,cy)
    p.scale(-side,1)
    const y=side*(cy-54)*position
    p.translate(-1,y)
    p.scale(.36,1.9)
    light(p,0,0,42,power*.67)
    p.scale(.26,1)
    light(p,0,0,28,power)
    p.restore()
  }
}

function glass(p:Pen,frame:Plate,t:number,leaving:boolean) {
  const {width:w,height:h,head}=frame
  const cut=outline(w,h,aperture(t))
  const face=p.createLinearGradient(0,0,w*.34,h)
  face.addColorStop(0,'#0c465eea')
  face.addColorStop(.17,'#052e43cd')
  face.addColorStop(.59,'#021d30dc')
  face.addColorStop(1,'#04182cdc')
  p.save()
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
  const rim=p.createLinearGradient(0,0,w,h)
  rim.addColorStop(0,'#aefffebf')
  rim.addColorStop(.17,'#a1faff45')
  rim.addColorStop(.4,'#68ddfc2c')
  rim.addColorStop(.76,'#a7fbff45')
  rim.addColorStop(1,'#c4fffbc4')
  p.strokeStyle=rim
  p.lineWidth=1.8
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
  const strength=smooth(0,.075,t)*(1-smooth(.7,.97,t))
  const span=smooth(.64,.91,t)
  const cx=w*.5,cy=h*.5
  if(!strength) return
  p.save()
  p.globalAlpha=strength
  for(const col of [-1,1]) {
    const side=cx+(cx-1)*col
    beam(p,cx,cy,side,cy,smooth(0,.185,t),0)
    for(const row of [-1,1]) {
      const top=cy+row*(cy-bevel)*f
      const edge=cy+row*(cy-sag)*f
      const inset=cx+(cx-corner)*col
      beam(p,side,cy,side,cy+row*(cy-bevel),f,.25)
      if(f && f<1) {
        light(p,side,top,21,.9)
        const ray=p.createLinearGradient(side,0,cx,0)
        ray.addColorStop(0,'#adfff8fa')
        ray.addColorStop(1,'#71d9ff2b')
        p.strokeStyle=ray
        const y=edge+camber(w,h,f)*row
        p.beginPath()
        p.moveTo(side,top)
        p.lineTo(inset,edge)
        p.quadraticCurveTo(cx+(inset-cx)*.5,y,cx,y)
        p.stroke()
      }
      if(!span) continue
      beam(p,side,top,inset,edge,smooth(0,.22,span),.16)
      const travel=smooth(.09,1,span)
      if(!travel) continue
      const x=inset+(cx-inset)*travel,y=edge+row*sag*travel*(2-travel)
      p.strokeStyle='rgba(158,250,255,'+(.08+.74*(1-travel))+')'
      p.beginPath()
      p.moveTo(inset,edge)
      p.quadraticCurveTo((x+inset)/2,edge+row*sag*travel,x,y)
      p.stroke()
      if(travel<1) light(p,x,y,11,Math.sin(travel*Math.PI))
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
  rim(p,w,h,t,leaving)
  if(aperture(t)>0) glass(p,frame,t,leaving)
  reflection(p,w,h,t)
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
