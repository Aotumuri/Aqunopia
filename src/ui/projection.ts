import { smooth } from '../core/math.ts'
import { at } from './dom.ts'
import { arrival, exposure, exposureAt, phase, type Exposure } from './sequence.ts'
import { stations } from './stations.ts'
import { trace, type Surface } from './trace.ts'

const end:Exposure={from:0,to:0,start:-Infinity,duration:0}

function contacts(panel:HTMLElement,body:DOMRectReadOnly) {
  const buttons=Array.from(panel.querySelectorAll('button'))
  const cx=body.right,cy=body.bottom
  return buttons.map(button=>{
    const box=button.getBoundingClientRect()
    const dx=box.left+box.width/2-cx,dy=box.top+box.height/2-cy
    const angle=Math.atan2(-dy*body.width,-dx*body.height)
    const label=button.querySelector('span')
    const path=button.querySelector('path')!
    const inner=!label
    return {
      button,path,label,angle,inner,wide:box.width*.584,high:box.height*.605,distance:Math.hypot(dx,dy),
      active:button.getAttribute('aria-pressed')==='true',
      radius:Math.min(box.width,box.height)*.52,
      start:arrival(angle,inner),
    }
  })
}

// Reveal the strokes and the reading itself. Never mask the interactive area
// or clip its focus ring. Clear the temporary styles once the reading is set.
function reveal(node:ReturnType<typeof contacts>[number],t:number) {
  if(node.button===document.activeElement && node.button.matches(':focus-visible')) t=1
  const line=phase(t,node.start,node.start+.26)
  const style=node.path.style
  if(node.active) node.button.style.setProperty('--lit',line===1?'':String(smooth(.28,.94,line)))
  if(line===1) {
    style.strokeDasharray=''
    style.strokeDashoffset=''
    style.opacity=''
  } else {
    style.strokeDasharray='1 1'
    style.strokeDashoffset=String(1-line)
    style.opacity=String(Math.min(1,line*9))
  }
  if(node.label) {
    const text=smooth(node.start+.069,node.start+.35,t)
    node.label.style.clipPath=text===1?'':'inset(0 '+(100-text*100)+'% 0 0)'
  }
}

export class Projection {
  private panel=at('#instruments')
  private orbit=at('.orbit')
  private dial=at('.cruise')
  private horizon=at('#horizon')
  private trigger=at('#openTools')
  private readout=at('#selection')
  private field=at<HTMLCanvasElement>('#projection')
  private pen=this.field.getContext('2d')!
  private visible=window.matchMedia('(prefers-reduced-motion: no-preference)')
  private forced=window.matchMedia('(forced-colors: active)')
  private nodes:ReturnType<typeof contacts>=[]
  private surface:Surface={width:0,height:0,origin:0,contacts:[],lens:{x:0,y:0,r:0}}
  private hovered:Element|null=null
  private frame=0
  private seq=end
  private progress=0

  private signal:(seq:Exposure|null)=>void

  constructor(signal:(seq:Exposure|null)=>void) {
    this.signal=signal
    const rebuild=()=>{
      if(!this.panel.hidden) {
        this.measure()
        this.paint(this.progress)
      }
    }
    new ResizeObserver(rebuild).observe(this.orbit)
    const observer=new MutationObserver(rebuild)
    for(const nav of this.panel.querySelectorAll('nav')) {
      observer.observe(nav,{subtree:true,childList:true,attributeFilter:['aria-pressed']})
    }
    const preference=()=>{
      if(!this.panel.hidden && this.frame) {
        this.signal(null)
        this.finish()
      }
    }
    this.visible.addEventListener('change',preference)
    this.forced.addEventListener('change',preference)
  }
  private measure() {
    const bounds=this.orbit.getBoundingClientRect()
    const {width,height}=bounds
    const controls=this.panel.querySelectorAll<HTMLElement>('#utilities button')
    const angles=stations(width,height,controls.length)
    controls.forEach((button,i)=>button.style.setProperty('--az',angles[i]+'rad'))
    this.nodes=contacts(this.panel,bounds)
    const glass=this.horizon.getBoundingClientRect()
    const lens={x:glass.left+glass.width/2-bounds.right,y:glass.top+glass.height/2-bounds.bottom,r:glass.width*.448}
    const origin=this.trigger.getBoundingClientRect().width/2
    this.surface={width,height,origin,contacts:this.nodes,lens}
    // A small reflection lives on the near face of the retrieval lens.
    // Its larger halo is on the canvas, behind the contrast backing.
    const rim=(origin+3)/Math.hypot(width,height)
    this.trigger.style.setProperty('--origin','calc(50% - '+width*rim+'px) calc(50% - '+height*rim+'px)')
    const scale=Math.min(window.devicePixelRatio,2)
    const w=Math.round((width+128)*scale),h=Math.round((height+128)*scale)
    if(this.field.width!==w || this.field.height!==h) {
      this.field.width=w
      this.field.height=h
      this.pen.setTransform(w/(width+128),0,0,h/(height+128),w*(width+64)/(width+128),h*(height+64)/(height+128))
    }
    for(const {path} of this.nodes) path.setAttribute('pathLength','1')
  }
  get open() { return this.seq.to===1 }
  point(target:Element|null) {
    if(this.hovered===target) return
    this.hovered=target
    if(!this.panel.hidden && !this.frame) this.paint(this.progress)
  }
  private paint(t:number) {
    this.progress=t
    trace(this.pen,this.surface,t,this.open,this.nodes.findIndex(n=>n.button===this.hovered))
    const wipe=50*(1-smooth(.095,.47,t))
    this.horizon.style.clipPath=wipe?'ellipse(50% '+(50-wipe)+'% at 50% 50%)':''
    const charge=String(smooth(0,.5,t))
    this.panel.style.setProperty('--charge',charge)
    this.dial.style.setProperty('--spill',charge)
    const strike=(1-smooth(.047,.214,t))*(this.open?1:smooth(0,.086,t))
    this.trigger.style.setProperty('--strike',strike?String(strike):'')
    this.readout.style.clipPath=t<.72?'inset(0 '+(50*(1-smooth(.38,.72,t)))+'%)':''
    for(const node of this.nodes) reveal(node,t)
  }
  private step=(now:number)=>{
    this.frame=0
    const t=exposureAt(this.seq,now)
    if(t===this.seq.to) this.finish()
    else {
      this.paint(t)
      this.frame=requestAnimationFrame(this.step)
    }
  }
  change(on:boolean) {
    if(this.open===on) return
    if(on && this.panel.hidden) {
      this.panel.hidden=false
      this.measure()
    }
    this.panel.inert=!on
    const now=performance.now()
    this.seq=exposure(this.seq,now,on,!this.visible.matches || this.forced.matches)
    cancelAnimationFrame(this.frame)
    this.signal(this.seq)
    this.step(now)
  }
  private finish() {
    cancelAnimationFrame(this.frame)
    this.frame=0
    this.seq={...this.seq,from:this.seq.to,duration:0}
    if(this.open) this.paint(1)
    else {
      this.panel.hidden=true
      this.dial.style.removeProperty('--spill')
      this.trigger.style.removeProperty('--strike')
      this.hovered=null
      this.nodes=[]
      this.surface.contacts=[]
      this.progress=0
    }
  }
  clear() {
    this.signal(null)
    this.seq=end
    this.finish()
  }
}
