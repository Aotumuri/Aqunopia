import { clamp, PI, TAU, vec, type Vec } from '../core/math.ts'
import { location } from '../state/validate.ts'
import { at, button, el, field, range, row, tool } from './dom.ts'
import type { Host } from './actions.ts'
import { coordinates } from './journal.ts'
import { nameOf } from './names.ts'

interface View { spin: number, tilt: number, zoom:number, center:Vec, slice:number, depth:number }

export function chart(host: Host) {
  const {tr,dive,options} = host, w=dive.world
  const eye=dive.position
  const root=el('div','stack')
  const canvas=el('canvas','chart')
  canvas.width=1360
  canvas.height=740
  canvas.setAttribute('aria-label',tr('map')+' · '+coordinates(eye))
  const ctx=canvas.getContext('2d')!
  let mode3=false
  const view: View = {spin:.62,tilt:.88,zoom:14,center:{...eye},slice:0,depth:eye.y}
  const hint=el('p','hint',tr('surveyHelp'))
  const legend=row(el('span','swatch',tr('track')),el('span','swatch',tr('contour')),
    el('span','scale'))
  const picked=el('div','hint')
  const inputs=['X','Y','Z'].map((axis,i)=>{
    const input=el('input')
    input.id='coordinate-'+axis
    input.type='number'
    input.step='any'
    input.required=true
    const point=w.target||eye
    input.value=String([point.x,point.y,point.z][i].toFixed(1))
    return input
  })
  const select=(p:Vec)=>{
    inputs.forEach((field,i)=>field.value=[p.x,p.y,p.z][i].toFixed(1))
    picked.textContent=tr('position')+'  '+coordinates(p)
  }
  function draw() {
    const {width,height}=canvas
    const {center,zoom,slice,depth}=view
    const angle=mode3?view.spin:0, tilt=mode3?view.tilt:0
    const s=Math.sin(angle), c=Math.cos(angle), h=Math.sin(tilt), t=Math.cos(tilt)
    const project=(x:number,y:number,z:number)=>{
      const a=x-center.x, b=y-center.y, d=z-center.z
      return [width/2+zoom*(c*a-s*d),height/2+zoom*((s*a+c*d)*t-b*h)]
    }
    ctx.clearRect(0,0,width,height)
    ctx.strokeStyle='#709dba32'
    ctx.lineWidth=1
    for(let i=1;i<8;i++){
      ctx.beginPath()
      ctx.ellipse(width/2,height/2,i*115,i*115*t,0,0,TAU)
      ctx.stroke()
    }
    ctx.strokeStyle='#85e8e54a'
    ctx.beginPath()
    ctx.moveTo(width/2-8,height/2)
    ctx.lineTo(width/2+8,height/2)
    ctx.moveTo(width/2,height/2-8)
    ctx.lineTo(width/2,height/2+8)
    ctx.stroke()
    for(const [x,y,z,k] of w.samples){
      if(slice && Math.abs(y-depth)>slice) continue
      const [u,v]=project(x,y,z)
      if(u<0||u>width||v<0||v>height) continue
      const size=clamp(zoom*1.06,3,19)
      ctx.fillStyle=k===0?'#85ffdd':k===2?'#a8bed69f':'hsla('+clamp(188-y*.25,185,246)+',72%,63%,.6)'
      ctx.beginPath()
      ctx.ellipse(u,v,k===0?4:size*.5,k===0?4:size*.5*t,0,0,TAU)
      ctx.fill()
    }
    const markers = [...w.observations.map(n=>n.p),...(w.target?[w.target]:[])]
    for(const p of markers) {
      if(slice && Math.abs(p.y-depth)>slice) continue
      const [u,v]=project(p.x,p.y,p.z)
      ctx.strokeStyle=p===w.target?'#ffcf82':'#f3f7ff'
      ctx.lineWidth=3
      ctx.beginPath()
      ctx.arc(u,v,p===w.target?14:8,0,TAU)
      ctx.stroke()
    }
    const [px,py]=project(eye.x,eye.y,eye.z)
    ctx.save()
    ctx.translate(px,py)
    ctx.rotate(Math.atan2(Math.sin(w.pose.yaw+angle),Math.cos(w.pose.yaw+angle)*t))
    ctx.fillStyle='#f5fffc'
    ctx.beginPath()
    ctx.moveTo(0,-21)
    ctx.lineTo(14,16)
    ctx.lineTo(0,9)
    ctx.lineTo(-14,16)
    ctx.closePath()
    ctx.fill()
    ctx.restore()
    ctx.fillStyle='#a4eeef'
    ctx.font='24px sans-serif'
    ctx.fillText('N',width-58+Math.sin(angle)*37,71-Math.cos(angle)*32)
    legend.lastElementChild!.textContent=(115/zoom).toFixed(1)+' m'
  }

  const plan=button(tr('plan'),()=>mode(false),'map')
  const volume=button(tr('volumeMap'),()=>mode(true),'box')
  function mode(v:boolean) {
    mode3=v
    plan.setAttribute('aria-pressed',String(!v))
    volume.setAttribute('aria-pressed',String(v))
    draw()
  }
  function zoom(f:number) {view.zoom=clamp(view.zoom*f,.013,88);draw()}
  function recenter() { view.center={...eye};view.zoom=14;draw() }
  const bar=row(plan,volume,tool('minus',tr('zoomOut'),()=>zoom(.66)),
    tool('plus',tr('zoomIn'),()=>zoom(1.5)),tool('focus',tr('center'),recenter))
  canvas.onwheel=e=>{e.preventDefault();zoom(e.deltaY>0?.87:1.15)}
  canvas.onpointerdown=e=>canvas.setPointerCapture(e.pointerId)
  canvas.onpointermove=e=>{
    if(!canvas.hasPointerCapture(e.pointerId)) return
    if(mode3) {
      view.spin+=e.movementX*.009
      view.tilt=clamp(view.tilt-e.movementY*.007,.05,PI*.47)
    } else {
      const f=canvas.width/canvas.clientWidth/view.zoom
      view.center.x-=e.movementX*f
      view.center.z-=e.movementY*f
    }
    draw()
  }
  const form=el('form','stack')
  const coordinatesRow=row(...inputs.map((input,i)=>field('XYZ'[i],input)))
  coordinatesRow.classList.add('coords')
  const submit=button(tr('sail'),()=>{},'bearing','primary')
  submit.type='submit'
  form.onsubmit=e=>{
    e.preventDefault()
    try {
      w.target=location(vec(inputs[0].valueAsNumber,inputs[1].valueAsNumber,inputs[2].valueAsNumber))
      dive.pilot.start('course',w)
      at<HTMLDialogElement>('#panel').close()
    } catch {host.tell('invalid')}
  }
  form.append(coordinatesRow,row(submit,button(tr('removeTarget'),()=>{
    w.target=null
    dive.pilot.start(null,w)
    select(eye)
    draw()
  })))
  root.append(bar,canvas,legend,hint,el('p','',tr('here')+'  ·  '+coordinates(eye)),
    range('slice',tr('slice'),0,0,120,1,n=>{view.slice=n;draw()},n=>n?'± '+n+' m':tr('allDepths')),
    range('chartDepth',tr('depth'),Math.round(-eye.y),0,Math.max(1200,Math.ceil(-eye.y)),1,n=>{view.depth=-n;draw()},n=>n+' m'),
    el('h2','',tr('bearings')),picked,form)
  if(w.observations.length) {
    const marks=el('details')
    marks.append(el('summary','',tr('observed')))
    for(const n of w.observations.toReversed()){
      marks.append(button((n.alias||nameOf(n.subject,options))+' · '+coordinates(n.p),()=>{
        select(n.p);view.center={...n.p};draw()
      },'marker','plain'))
    }
    root.append(marks)
  }
  mode(false)
  return root
}
