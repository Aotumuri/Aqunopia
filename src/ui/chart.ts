import { smooth, vec, type Vec } from '../core/math.ts'
import { location } from '../state/validate.ts'
import { at, button, el, field, markRange, range, row, tool } from './dom.ts'
import type { Host } from './actions.ts'
import { coordinate, coordinates } from './journal.ts'
import { nameOf } from './names.ts'
import { chartFrame, depthLimit, focusDepth, pickSample, grip, levelRuler, type ChartView } from '../explore/projection.ts'
import { gestures } from './gestures.ts'
import { ReturnLayer } from './return-layer.ts'
import { soundings } from './soundings.ts'

export function chart(host: Host) {
  const {tr,dive,options} = host, w=dive.world
  const eye=dive.position
  const root=el('div','stack survey')
  const glass=el('div','plot')
  const canvas=el('canvas','chart')
  canvas.tabIndex=0
  canvas.setAttribute('aria-describedby','surveyHelp chartKeys')
  canvas.setAttribute('aria-keyshortcuts','ArrowLeft ArrowRight ArrowUp ArrowDown Home Enter Plus -')
  const depthMarks=el('div','levelRuler')
  depthMarks.setAttribute('aria-hidden','true')
  glass.append(depthMarks,canvas)
  canvas.setAttribute('aria-label',tr('map')+' · '+coordinates(eye))
  const ctx=canvas.getContext('2d')!
  const layer=new ReturnLayer()
  const marks=w.observations.map(n=>n.p)
  const maxDepth=depthLimit(eye,w.samples,marks)
  const view:ChartView={volume:false,spin:.62,tilt:.88,zoom:14,center:{...eye},slice:0,depth:+coordinate(Math.min(eye.y,0))}
  let selected:Vec|undefined
  const plane=()=>{
    const w=Math.max(1,canvas.clientWidth)
    const unit=1360/Math.max(500,w)
    return chartFrame(view,unit*w,unit*canvas.clientHeight)
  }
  const hint=el('p','hint',tr('surveyHelp'))
  const keys=el('p','hint chartKeys',tr('chartKeys'))
  keys.id='chartKeys'
  hint.id='surveyHelp'
  const scale=el('span','interval')
  scale.title=tr('ringScale')
  const legend=row(el('span','swatch',tr('track')),el('span','swatch',tr('floorReturn')),
    el('span','swatch',tr('returns')),el('span','swatch',tr('observed')),scale)
  legend.classList.add('unfold')
  const status=el('div','readout')
  status.setAttribute('role','status')
  const bandLabel=el('span'),contact=el('span','chosen'),out=el('span','beyond',tr('outside'))
  status.append(bandLabel,contact,out)
  const slice=range('slice',tr('slice'),0,0,Math.min(120,maxDepth),1,n=>{
    view.slice=n
    draw()
  },n=>n?'± '+n+' m':tr('allDepths'))
  const depth=range('chartDepth',tr('depth'),-view.depth,0,maxDepth,.1,n=>{
    view.depth=-n
    draw()
  },n=>coordinate(n)+' m')
  function focus(p:Vec) {
    focusDepth(view,p)
    view.depth=+coordinate(view.depth)
    const slider=depth.querySelector('input')!
    slider.value=coordinate(-view.depth)
    markRange(slider)
    depth.querySelector('.value')!.textContent=coordinate(slider.valueAsNumber)+' m'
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
  let rulerKey=''
  function ruler(f:ReturnType<typeof plane>) {
    if(!view.volume) return
    const unit=f.width/canvas.clientWidth
    const y=selected && f.inside(selected.y)?f.depthLine(selected.y)/unit:-1
    const inScale=y>=14 && y<=canvas.clientHeight-14
    const key=[f.t,f.zoom,f.level,canvas.clientWidth,canvas.clientHeight,y].join('|')
    if(key===rulerKey) return
    rulerKey=key
    const marks=levelRuler(f,unit).filter(m=>!inScale || Math.abs(m.top-y)>22)
    depthMarks.replaceChildren(...marks.map(({depth,top,primary})=>{
      const name=depth>=10000?(depth/1000).toFixed(1)+'k':String(+depth.toFixed(1))
      const mark=el('span',primary?'level':'',name+(primary?' m':''))
      mark.style.top=top+'px'
      return mark
    }))
    if(inScale && selected) {
      const mark=el('span','pickedLevel'+(Math.abs(selected.y-f.level)<.051?' level':''),coordinate(-selected.y)+' m')
      mark.style.top=y+'px'
      depthMarks.append(mark)
    }
  }
  function draw() {
    const f=plane()
    if(canvas.clientWidth && canvas.clientHeight) {
      ctx.setTransform(canvas.width/f.width,0,0,canvas.height/f.height,0,0)
      const step=soundings(ctx,f,layer,w.samples,marks,eye,w.pose.yaw,w.target,selected)
      ruler(f)
      if(scale.textContent!==step.meters+' m') scale.textContent=step.meters+' m'
      scale.style.setProperty('--length',step.interval+'px')
    }
    depth.hidden=!view.slice
    const band=view.slice?Math.max(0,-view.depth-view.slice).toFixed(1)+' – '+
      (view.slice-view.depth).toFixed(1)+' m':tr('allDepths')
    const point=selected && f.inside(selected.y)?coordinates(selected):''
    if(bandLabel.textContent!==band) bandLabel.textContent=band
    if(contact.textContent!==point) contact.textContent=point
    out.hidden=f.inside(eye.y)
  }

  const plan=button(tr('plan'),()=>mode(false),'map')
  const volume=button(tr('volumeMap'),()=>mode(true),'box')
  function mode(v:boolean) {
    view.volume=v
    depthMarks.hidden=!v
    plan.setAttribute('aria-pressed',String(!v))
    volume.setAttribute('aria-pressed',String(v))
    draw()
  }
  function zoom(f:number) { grip(view,f);draw() }
  function recenter() { focus(eye);view.zoom=14;draw() }
  const tools=row(tool('minus',tr('zoomOut'),()=>zoom(1/1.5)),tool('plus',tr('zoomIn'),()=>zoom(1.5)),
    tool('focus',tr('center'),recenter))
  const bar=row(row(plan,volume),tools)
  bar.classList.add('plotModes')
  const pick=(x:number,y:number,radius:number)=>{
    const hit=pickSample(plane(),w.samples,marks,x,y,radius)
    if(hit) {
      selected=hit
      select(hit)
      draw()
    }
  }
  gestures(canvas,view,{plane,draw,pick,recenter})
  const resize=new ResizeObserver(()=>{
    if(!canvas.clientWidth || !canvas.clientHeight) return
    const d=canvas.clientWidth<510?2:Math.min(2,devicePixelRatio)
    canvas.width=Math.round(canvas.clientWidth*d)
    canvas.height=Math.round(canvas.clientHeight*d)
    draw()
  })
  resize.observe(canvas)
  at('#panel').addEventListener('close',()=>resize.disconnect(),{once:true})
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
  root.append(bar,glass,legend,status,slice,depth,hint,keys,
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
  function develop(t:number) {
    const radius=112*smooth(.23,.83,t)
    glass.style.maskImage=radius>=112?'':'radial-gradient(ellipse farthest-corner,'+
      'black '+(radius-11)+'%,transparent '+radius+'%)'
  }
  return {element:root,develop}
}
