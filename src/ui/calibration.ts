// The instruments show the vertical lens angle and the selected master
// level. They never sample the microphone or fabricate a live spectrum.
import { radians, smooth } from '../core/math.ts'
import { light } from './trace.ts'
import { el } from './dom.ts'
import type { Options } from '../state/session.ts'

type Pen=CanvasRenderingContext2D
const mint='#9fffee',ice='#a5edf9',faint='#9adde75c'

function arc(p:Pen,r:number,a:number,b:number,tone:string,width=1) {
  p.beginPath()
  p.arc(0,0,r,a,b)
  p.strokeStyle=tone
  p.lineWidth=width
  p.stroke()
}

function ray(p:Pen,a:number,r:number,end:number,tone:string,width=1) {
  const c=Math.cos(a),s=Math.sin(a)
  p.beginPath()
  p.moveTo(r*c,r*s)
  p.lineTo(end*c,end*s)
  p.strokeStyle=tone
  p.lineWidth=width
  p.stroke()
}

function lens(p:Pen,degrees:number,t:number) {
  p.translate(23,56)
  p.scale(.92,.92)
  const angle=degrees*radians*.5,lit=t*50*radians
  const rim=Math.min(lit,angle)
  const length=14+47*smooth(0,.58,t)
  arc(p,66,-lit,lit,faint)
  for(let i=-10;i<=10;i++){
    const a=i*5*radians
    if(Math.abs(a)>lit) continue
    ray(p,a,68,i%2===0?74:71,Math.abs(a)<angle?mint:ice,i%2===0?1.4:.7)
  }
  const g=p.createRadialGradient(0,0,5,0,0,61)
  g.addColorStop(0,'#4ee2e508')
  g.addColorStop(.78,'#34bdff30')
  g.addColorStop(1,'#38deed6b')
  p.fillStyle=g
  p.beginPath()
  p.moveTo(0,0)
  p.arc(0,0,length,-rim,rim)
  p.fill()
  for(const r of [14,29,45]) if(r<length) arc(p,r,-rim,rim,faint)
  arc(p,length,-rim,rim,mint,1.62)
  for(const a of [-rim,rim]){
    ray(p,a,4,length,ice)
    ray(p,a,length-2,length+6,mint,1.7)
    light(p,Math.cos(a)*length,Math.sin(a)*length,10,.78)
  }
  p.setLineDash([3,4])
  ray(p,0,6,85*t,ice)
  p.setLineDash([])
  arc(p,8,Math.PI-rim*1.6,Math.PI+rim*1.6,mint,2.6)
  light(p,0,0,10,1)
}

function level(p:Pen,volume:number,sound:boolean,t:number) {
  p.translate(55,59)
  const start=Math.PI*.74,span=Math.PI*1.52
  const stop=start+span*t
  const value=start+span*Math.min(volume,t)
  const tone=sound?mint:'#c3ddea'
  arc(p,47,start,stop,faint)
  for(let i=0;i<=50*t;i++) {
    const a=start+span*i/50
    ray(p,a,i%5?40:37,44,a<=value?tone:'#84b5c591',i%5?1:1.7)
  }
  arc(p,32,start,stop,faint,1.1)
  if(volume>0) arc(p,32,start,value,tone,2.6)
  ray(p,value,26,49,tone,1.5)
  light(p,Math.cos(value)*32,Math.sin(value)*32,10,sound?.95:.4)
  p.strokeStyle=tone
  p.lineWidth=1.8
  p.setLineDash([78*smooth(.03,.6,t),100])
  p.stroke(new Path2D('M-16-5 L-9-5 L-1-12 V12 L-9 5 H-16 Z'))
  p.setLineDash([])
  const wave=smooth(.31,.8,t)
  if(!wave) return
  if(!sound || !volume) {
    p.setLineDash([15*wave,20])
    p.stroke(new Path2D('M6-5 L16 5 M6 5 L16-5'))
    p.setLineDash([])
    return
  }
  for(let i=0;i<3;i++) arc(p,7+5*i,-.62*wave,.62*wave,volume>i/3?tone:faint,1.85)
}

export function instrument(key:'volume'|'fov',field:HTMLLabelElement,o:Options) {
  const face=el('canvas','dial')
  face.setAttribute('aria-hidden','true')
  face.width=face.height=336
  const p=face.getContext('2d')!
  field.classList.add('dial-field')
  field.prepend(face)
  const marks=field.querySelectorAll<HTMLElement>('span,input')
  function draw(t:number) {
    // Follow the outer ticks into the readout, then release all masks.
    // Interaction settles the enclosing sheet and both faces at once.
    const progress=smooth(.214,.83,t)
    const edge=smooth(.49,.93,t)*135-17
    const line=edge>113?'':'linear-gradient(to right,black '+(edge-10)+'%,transparent '+(edge+10)+'%)'
    for(const item of marks) item.style.maskImage=line
    p.setTransform(3,0,0,3,0,0)
    p.clearRect(0,0,112,112)
    if(progress<=0) return
    if(key==='fov') lens(p,o.fov,progress)
    else level(p,o.volume,o.sound,progress)
  }
  field.addEventListener('input',()=>draw(1))
  return draw
}
