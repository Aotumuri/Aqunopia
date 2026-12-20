import { smooth } from '../core/math.ts'
import { fitSheet, revealWriting, watchWriting } from './viewport.ts'
import { at, el } from './dom.ts'
import { halo, plate, readingLight, type Plate } from './plate.ts'
import { exposure, exposureAt, type Exposure } from './sequence.ts'
import type { Host } from './actions.ts'

// Preserve the native top layer and native close. After dismissal only the
// noninteractive light field is visible. Never clone the user's form or image.
class Sheet {
  private panel=at<HTMLDialogElement>('#panel')
  private body=at('#content')
  private hud=at('#hud')
  private top=at('#panel header')
  private pane=el('canvas','plate')
  private track=el('div','sheet-depth')
  private pen=this.pane.getContext('2d')!
  private motion=matchMedia('(prefers-reduced-motion: no-preference)')
  private contrast=matchMedia('(forced-colors: active)')
  private shape:Plate={width:0,height:0,head:0}
  private seq:Exposure={from:0,to:0,start:-Infinity,duration:0}
  private frame=0
  private develop?:(t:number)=>void
  private signal:Host['signal']

  constructor(signal:Host['signal']) {
    this.signal=signal
    this.pane.setAttribute('aria-hidden','true')
    this.track.setAttribute('aria-hidden','true')
    new MutationObserver(()=>{
      if(!this.panel.open && this.seq.to) this.start(false)
    }).observe(this.panel,{attributeFilter:['open']})
    const resize=()=>{
      if(!this.panel.open || !this.seq.to) return
      this.measure()
      revealWriting(this.body)
      this.paint(exposureAt(this.seq,performance.now()))
    }
    const observer=new ResizeObserver(resize)
    for(const item of [this.panel,this.body,this.top]) observer.observe(item)
    // A growing list changes scrollHeight without resizing its viewport.
    const contents=new ResizeObserver(()=>{ if(this.panel.open && !this.frame) this.reading() })
    const watch=()=>{
      contents.disconnect()
      if(this.body.firstElementChild) contents.observe(this.body.firstElementChild)
    }
    watch()
    new MutationObserver(watch).observe(this.body,{childList:true})
    const release=watchWriting(this.panel,this.body,resize)
    this.body.addEventListener('scroll',()=>{ if(this.seq.to && !this.frame) this.reading() },{passive:true})
    const settle=()=>{
      release()
      if(this.frame) {
        this.signal(null)
        this.finish()
      }
    }
    this.panel.addEventListener('keydown',e=>{
      if(e.key!=='Escape') settle()
      if(e.altKey || e.ctrlKey || e.metaKey || e.shiftKey || e.isComposing) return
      if(e.target!==this.panel && !this.top.contains(e.target as Node)) return
      const b=this.body, step=b.clientHeight*.85
      switch(e.key) {
        case 'Home': b.scrollTop=0; break
        case 'End': b.scrollTop=b.scrollHeight; break
        case 'PageUp': b.scrollTop-=step; break
        case 'PageDown': b.scrollTop+=step; break
        case 'ArrowUp': b.scrollTop-=38; break
        case 'ArrowDown': b.scrollTop+=38; break
        default: return
      }
      e.preventDefault()
    },true)
    this.panel.addEventListener('pointerdown',settle,true)
    this.panel.addEventListener('wheel',settle,{passive:true})
    this.top.addEventListener('wheel',e=>{
      if(e.ctrlKey || e.metaKey || !e.deltaY) return
      const unit=e.deltaMode===2?this.body.clientHeight:e.deltaMode===1?18:1
      this.body.scrollTop+=e.deltaY*unit
    },{passive:true})
    this.motion.addEventListener('change',settle)
    this.contrast.addEventListener('change',settle)
    window.addEventListener('blur',settle)
    document.addEventListener('visibilitychange',()=>{if(document.hidden) settle()})
  }

  private measure() {
    const {width,height,left,top}=this.panel.getBoundingClientRect()
    this.shape={width,height,head:this.body.offsetTop}
    const w=width+halo*2,h=height+halo*2
    const scale=Math.min(devicePixelRatio,2)
    const x=Math.ceil(w*scale),y=Math.ceil(h*scale)
    if(this.pane.width!==x || this.pane.height!==y) {
      this.pane.width=x
      this.pane.height=y
      this.pen.setTransform(x/w,0,0,y/h,halo*x/w,halo*y/h)
    }
    Object.assign(this.pane.style,{
      left:left-halo+'px',top:top-halo+'px',width:w+'px',height:h+'px',
    })
  }

  private reading() {
    const {clientHeight:h,scrollTop:y,scrollHeight:total}=this.body
    const {height,head}=this.shape
    const extent=total-h
    // Round off clipped lines on both edges. Keep the first and last
    // line fully lit at rest, including fields beneath a soft keyboard.
    const above=Math.min(12,y),below=Math.min(32,extent-y)
    const start=above>1?'transparent,black '+above+'px':'black'
    const end=below>1?'black '+(h-below)+'px,transparent '+(h-below*.15)+'px':'black'
    this.body.style.maskImage=h>=124 && (above>1 || below>1)?
      'linear-gradient('+start+','+end+')':''
    const length=height-head-54
    this.track.hidden=extent<2 || length<24
    if(this.track.hidden) return
    const {top,right}=this.panel.getBoundingClientRect()
    const size=Math.max(18,length*h/total)
    this.track.style.left=right-8+'px'
    this.track.style.top=top+head+10+(length-size)*Math.min(1,Math.max(0,y/extent))+'px'
    this.track.style.height=size+'px'
  }

  private paint(t:number) {
    // Retire background readings as light fills the glass. A dim bearing
    // behind the title would still look like text from the moving page.
    this.hud.style.opacity=String(1-smooth(.015,.55,t))
    plate(this.pen,this.shape,t,!this.seq.to)
    if(!this.seq.to) return
    this.develop?.(t)
    if(t===1) {
      this.develop=undefined
      this.top.style.maskImage=''
      this.reading()
      return
    }
    // A mask changes transmission only. The controls remain operable at once.
    const {height,head}=this.shape
    const cy=height*.5-head
    const {extent,title}=readingLight(height,t)
    const solid=Math.max(0,extent-14)
    this.body.style.maskImage=extent===0?'linear-gradient(transparent,transparent)':
      'linear-gradient(transparent '+(cy-extent)+
      'px,black '+(cy-solid)+'px,black '+(cy+solid)+'px,transparent '+(cy+extent)+'px)'
    this.top.style.maskImage='linear-gradient(to right,black '+(title-7)+'%,transparent '+title+'%)'
  }

  start(on:boolean,develop?:(t:number)=>void) {
    this.develop=develop
    const now=performance.now()
    const still=!this.motion.matches || this.contrast.matches || document.hidden
    const seq=exposure(this.seq,now,on,still)
    this.seq={...seq,duration:Math.ceil(seq.duration*.84),sheet:true}
    if(on) {
      fitSheet(this.panel)
      this.track.hidden=true
      this.panel.prepend(this.pane,this.track)
      this.measure()
    } else {
      this.track.remove()
      this.body.style.maskImage=this.top.style.maskImage=''
      this.panel.parentElement!.append(this.pane)
    }
    this.signal(this.seq)
    cancelAnimationFrame(this.frame)
    this.step(now)
  }

  private step=(now:number)=>{
    const t=exposureAt(this.seq,now)
    if(t===this.seq.to) this.finish()
    else {
      this.paint(t)
      this.frame=requestAnimationFrame(this.step)
    }
  }

  private finish() {
    cancelAnimationFrame(this.frame)
    this.frame=0
    this.seq={...this.seq,from:this.seq.to,duration:0}
    if(this.seq.to) this.paint(1)
    else {
      this.pane.remove()
      this.hud.style.opacity=''
    }
  }
}

let current:Sheet|undefined
export function projectSheet(host:Host,develop?:(t:number)=>void) {
  current??=new Sheet(host.signal)
  current.start(true,develop)
}
