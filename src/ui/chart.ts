import { clamp, vec, type Vec } from '../core/math.ts'
import { location } from '../state/validate.ts'
import { at, button, el, field, markRange, range, row, tool } from './dom.ts'
import type { Host } from './actions.ts'
import { coordinate, coordinates } from './journal.ts'
import { nameOf } from './names.ts'
import { chartFrame, depthLimit, focusDepth, pickSample, turn, type ChartView } from '../explore/projection.ts'
import { soundings } from './soundings.ts'

export function chart(host: Host) {
  const {tr,dive,options} = host, w=dive.world
  const eye=dive.position
  const root=el('div','stack')
  const canvas=el('canvas','chart')
  canvas.width=1360
  canvas.height=740
  canvas.setAttribute('aria-label',tr('map')+' · '+coordinates(eye))
  const ctx=canvas.getContext('2d')!
  const marks=w.observations.map(n=>n.p)
  const maxDepth=depthLimit(eye,w.samples,marks)
  const view:ChartView={volume:false,spin:.62,tilt:.88,zoom:14,center:{...eye},slice:0,depth:Math.min(eye.y,0)}
  let selected:Vec|undefined
  const plane=()=>chartFrame(view,canvas.width,canvas.height)
  const hint=el('p','hint',tr('surveyHelp'))
  const legend=row(el('span','swatch',tr('track')),el('span','swatch',tr('contour')),
    el('span','swatch',tr('observed')),el('span','scale'))
  const status=el('div','readout')
  status.setAttribute('role','status')
  const slice=range('slice',tr('slice'),0,0,Math.min(120,maxDepth),1,n=>{
    view.slice=n
    draw()
  },n=>n?'± '+n+' m':tr('allDepths'))
  const depth=range('chartDepth',tr('depth'),Math.round(-view.depth),0,maxDepth,1,n=>{
    view.depth=-n
    draw()
  },n=>n+' m')
  function focus(p:Vec) {
    focusDepth(view,p)
    const slider=depth.querySelector('input')!
    slider.value=String(Math.round(-view.depth))
    markRange(slider)
    depth.querySelector('.value')!.textContent=slider.value+' m'
  }
  const picked=el('div','hint')
  const inputs=['X','Y','Z'].map((axis,i)=>{
    const input=el('input')
    input.id='coordinate-'+axis
    input.type='number'
    input.step='any'
    input.required=true
    input.oninput=()=>{selected=undefined;picked.textContent='';draw()}
    const point=w.target||eye
    input.value=coordinate([point.x,point.y,point.z][i])
    return input
  })
  const select=(p:Vec)=>{
    inputs.forEach((field,i)=>field.value=coordinate([p.x,p.y,p.z][i]))
    picked.textContent=tr('position')+'  '+coordinates(p)
  }
  function draw() {
    const f=plane()
    soundings(ctx,f,w.samples,marks,eye,w.pose.yaw,w.target,selected)
    legend.lastElementChild!.textContent=(115/view.zoom).toFixed(1)+' m'
    depth.hidden=!view.slice
    const band=view.slice?Math.max(0,-view.depth-view.slice).toFixed(1)+' – '+
      (view.slice-view.depth).toFixed(1)+' m':tr('allDepths')
    const point=selected && f.inside(selected.y)?coordinates(selected):''
    status.textContent=[band,point,!f.inside(eye.y)?tr('outside'):''].filter(Boolean).join('   ·   ')
  }

  const plan=button(tr('plan'),()=>mode(false),'map')
  const volume=button(tr('volumeMap'),()=>mode(true),'box')
  function mode(v:boolean) {
    view.volume=v
    plan.setAttribute('aria-pressed',String(!v))
    volume.setAttribute('aria-pressed',String(v))
    draw()
  }
  function zoom(f:number) {view.zoom=clamp(view.zoom*f,.013,88);draw()}
  function recenter() { focus(eye);view.zoom=14;draw() }
  const bar=row(plan,volume,tool('minus',tr('zoomOut'),()=>zoom(.66)),
    tool('plus',tr('zoomIn'),()=>zoom(1.5)),tool('focus',tr('center'),recenter))
  canvas.onwheel=e=>{e.preventDefault();zoom(e.deltaY>0?.87:1.15)}
  let drag:{id:number,x:number,y:number,moved:boolean}|undefined
  canvas.onpointerdown=e=>{
    if(drag || e.button!==0) return
    drag={id:e.pointerId,x:e.clientX,y:e.clientY,moved:false}
    canvas.setPointerCapture(e.pointerId)
  }
  canvas.onpointermove=e=>{
    if(drag?.id!==e.pointerId) return
    const dx=e.clientX-drag.x,dy=e.clientY-drag.y
    if(!drag.moved && Math.hypot(dx,dy)<4) return
    drag.moved=true
    drag.x=e.clientX
    drag.y=e.clientY
    const scale=view.volume?1:canvas.width/canvas.clientWidth
    turn(view,dx*scale,dy*scale)
    draw()
  }
  canvas.onlostpointercapture=e=>{if(drag?.id===e.pointerId) drag=undefined}
  canvas.onpointerup=e=>{
    if(drag?.id!==e.pointerId || drag.moved) return
    const rect=canvas.getBoundingClientRect()
    const scale=canvas.width/rect.width
    const hit=pickSample(plane(),w.samples,marks,(e.clientX-rect.left)*scale,
      (e.clientY-rect.top)*canvas.height/rect.height,11*scale)
    if(hit) {
      selected=hit
      select(hit)
      draw()
    }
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
    selected=undefined
    select(eye)
    draw()
  })))
  root.append(bar,canvas,legend,status,slice,depth,hint,
    el('p','',tr('here')+'  ·  '+coordinates(eye)),
    el('h2','',tr('bearings')),picked,form)
  if(w.observations.length) {
    const list=el('details')
    list.append(el('summary','',tr('observed')))
    for(const n of w.observations.toReversed()){
      list.append(button((n.alias||nameOf(n.subject,options))+' · '+coordinates(n.p),()=>{
        selected=n.p
        select(n.p)
        focus(n.p)
        draw()
        canvas.scrollIntoView({block:'center'})
      },'marker','plain'))
    }
    root.append(list)
  }
  mode(false)
  return root
}
