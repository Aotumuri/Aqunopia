import { smooth } from '../core/math.ts'
import { at, el } from './dom.ts'
import { aperture, halo, plate, type Plate } from './plate.ts'
import { exposure, exposureAt, type Exposure } from './sequence.ts'
import type { Host } from './actions.ts'

// Preserve the native top layer and native close. After dismissal only the
// noninteractive light field is visible. Never clone the user's form or image.
class Sheet {
  private panel=at<HTMLDialogElement>('#panel')
  private body=at('#content')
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
      this.paint(exposureAt(this.seq,performance.now()))
    }
    const observer=new ResizeObserver(resize)
    for(const item of [this.panel,this.body,this.top]) observer.observe(item)
    this.panel.addEventListener('scroll',()=>{ if(this.seq.to && !this.frame) this.reading() },{passive:true})
    window.addEventListener('resize',resize)
    const settle=()=>{
      if(this.frame) {
        this.signal(null)
        this.finish()
      }
    }
    this.panel.addEventListener('keydown',e=>{if(e.key!=='Escape') settle()},true)
    this.panel.addEventListener('pointerdown',settle,true)
    this.panel.addEventListener('wheel',settle,{passive:true})
    this.motion.addEventListener('change',settle)
    this.contrast.addEventListener('change',settle)
    window.addEventListener('blur',settle)
    document.addEventListener('visibilitychange',()=>{if(document.hidden) settle()})
  }

  private measure() {
    const {width,height,left,top}=this.panel.getBoundingClientRect()
    this.shape={width,height,head:this.top.offsetHeight}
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
    const {clientHeight:h,scrollTop:y,scrollHeight:total}=this.panel
    const {height,head}=this.shape
    const extent=total-h
    const bottom=h+y-this.body.offsetTop
    this.body.style.maskImage=extent-y>1?
      'linear-gradient(black '+(bottom-32)+'px,transparent '+(bottom-5)+'px)':''
    this.panel.classList.toggle('scrolled',y>1)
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
    const lit=aperture(t-.037)*(height*.5+30)
    this.body.style.maskImage=lit===0?'linear-gradient(transparent,transparent)':
      'linear-gradient(transparent '+(cy-lit-14)+
      'px,black '+(cy-lit)+'px,black '+(cy+lit)+'px,transparent '+(cy+lit+14)+'px)'
    const front=128*smooth(.44,.875,t)-14
    this.top.style.maskImage='linear-gradient(to right,black '+(front-7)+'%,transparent '+front+'%)'
  }

  start(on:boolean,develop?:(t:number)=>void) {
    this.develop=develop
    const now=performance.now()
    const still=!this.motion.matches || this.contrast.matches || document.hidden
    const seq=exposure(this.seq,now,on,still)
    this.seq={...seq,duration:Math.ceil(seq.duration*.84),sheet:true}
    if(on) {
      this.track.hidden=true
      this.panel.prepend(this.pane,this.track)
      this.measure()
    } else {
      this.track.remove()
      this.panel.classList.remove('scrolled')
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
    else this.pane.remove()
  }
}

let current:Sheet|undefined
export function projectSheet(host:Host,develop?:(t:number)=>void) {
  current??=new Sheet(host.signal)
  current.start(true,develop)
}
