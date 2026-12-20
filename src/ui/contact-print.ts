import { smooth } from '../core/math.ts'
import { at, el } from './dom.ts'
import type { Host } from './actions.ts'
import type { Exposure } from './sequence.ts'

type Change=NonNullable<Exposure['print']>

// Trace only the new reading. The picture itself stays in a native image,
// outside the optical layer. Neither its pixels nor form values are copied.
function trace(root:HTMLElement,change?:Change) {
  const section=change==='section',back=change==='index'
  const active=section?'.sections button[aria-pressed=true]':'.sections button'
  const marks=[...root.querySelectorAll<HTMLElement>(active)].map(button=>{
    const path=button.querySelector('path')!
    path.setAttribute('pathLength','1')
    return {button,path,label:button.querySelector('span')!}
  })
  const picture=section?null:root.querySelector<HTMLElement>('.journal>.negative,.entry:only-child .negative')
  const caption=section?null:root.querySelector<HTMLElement>('.journal>.caption,.entry:only-child .caption')
  const image=picture?.querySelector('img')
  const slit=el('span','slit')
  slit.setAttribute('aria-hidden','true')
  const surface=picture??caption
  surface?.append(slit)
  root.dataset.trace=change??'opening'
  return (t:number)=>{
    const ready=t>=1
    for(const [i,{path,button,label}] of marks.entries()) {
      const delay=section?0:.04*Math.abs(2*i-3)
      const progress=smooth(.03+delay,.72+delay,t)
      button.style.setProperty('--reach',ready?'':100*progress+'%')
      if(section) continue
      path.style.strokeDasharray=ready?'':'1'
      path.style.strokeDashoffset=ready?'':String(1-progress)
      label.style.clipPath=ready?'':'inset(0 '+100*(1-smooth(.28+delay,.84+delay,t))+'% 0 0)'
    }
    if(ready) {
      slit.remove()
      if(image) image.style.maskImage=''
      delete root.dataset.trace
      return
    }
    if(section) return
    const sweep=smooth(.11,.91,t)
    const gap=(back?1-sweep:sweep)*53
    slit.style.setProperty('--spread',gap+'%')
    slit.style.setProperty('--length',100*smooth(.02,.34,t)+'%')
    slit.style.opacity=String(1-smooth(.68,1,t))
    if(image) {
      const rim=Math.min(2.4,gap)
      const dark=back?'black ':'transparent ',lit=back?'transparent ':'black '
      image.style.maskImage='linear-gradient('+dark+(50-gap-rim)+'%,'+lit+(50-gap+rim)+'%,'+
        lit+(50+gap-rim)+'%,'+dark+(50+gap+rim)+'%)'
    }
  }
}

// A deliberate change of reading gets one short call and a newly marked
// surface. Typing, hover, focus and scrolling never retrigger the sound.
export function prints(root:HTMLElement,host:Host) {
  const panel=at<HTMLDialogElement>('#panel')
  let last=-Infinity
  let stop:(()=>void)|undefined
  function change(print:Change) {
    stop?.()
    if(!root.isConnected || !panel.open || document.hidden) return
    const motion=matchMedia('(prefers-reduced-motion: no-preference)')
    const forced=matchMedia('(forced-colors: active)')
    const start=performance.now()
    const span=start-last<350?94:print==='section'?128:print==='index'?163:195
    last=start
    const duration=motion.matches && !forced.matches?span:0
    host.signal({start,duration,sheet:true,from:0,to:1,print})
    if(!duration) return
    const paint=trace(root,print)
    const guard=new AbortController()
    const {signal}=guard
    let frame=0
    const finish=()=>{
      cancelAnimationFrame(frame)
      paint(1)
      guard.abort()
      stop=undefined
    }
    const interrupt=()=>{
      if(panel.open && root.isConnected) host.signal(null)
      finish()
    }
    stop=finish
    panel.addEventListener('pointerdown',interrupt,{signal,capture:true})
    panel.addEventListener('keydown',interrupt,{signal,capture:true})
    panel.addEventListener('wheel',interrupt,{signal,passive:true})
    motion.addEventListener('change',interrupt,{signal})
    forced.addEventListener('change',interrupt,{signal})
    window.addEventListener('blur',interrupt,{signal})
    document.addEventListener('visibilitychange',interrupt,{signal})
    const step=(now:number)=>{
      if(now>=start+duration || !panel.open || !root.isConnected) return finish()
      paint(Math.max(0,(now-start)/duration))
      frame=requestAnimationFrame(step)
    }
    step(start)
  }
  return {change,opening:()=>trace(root)}
}
