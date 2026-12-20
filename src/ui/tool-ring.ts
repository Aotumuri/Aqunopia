import { radians } from '../core/math.ts'
import { at, el } from './dom.ts'
import type { Host } from './actions.ts'
import { Projection } from './projection.ts'
import { horizon } from './horizon.ts'
import { icon } from './icons.ts'
import type { Translate } from './text.ts'

// The ring is a disclosure. It does not take over the simulation or trap focus.
export class ToolRing {
  private projection:Projection
  private trigger=at<HTMLButtonElement>('#openTools')
  private panel=at('#instruments')
  private scope=at<HTMLCanvasElement>('#horizon')
  private hint=at('#selection')
  private name=el('span')
  private tr!:Translate
  private yaw=NaN
  private pitch=NaN
  private selected:HTMLButtonElement|null=null

  constructor(signal:Host['signal']) {
    this.projection=new Projection(signal)
    const toggle=()=>this.projection.open?this.close():this.open()
    this.trigger.onclick=toggle
    this.panel.addEventListener('pointerover',event=>this.describe(event.target))
    this.panel.addEventListener('focusin',event=>this.describe(event.target))
    this.panel.addEventListener('pointerleave',()=>this.describe(document.activeElement))
    this.panel.addEventListener('click',event=>{
      if(event.detail && event.target instanceof Element && event.target.closest('button')) this.close()
    },true)
    const outside=(event:Event)=>{
      const target=event.target
      if(target instanceof Node && !this.panel.contains(target) && !this.trigger.contains(target)) this.close(false)
    }
    document.addEventListener('pointerdown',outside)
    document.addEventListener('focusin',outside)
    window.addEventListener('blur',()=>this.clear())
    document.addEventListener('visibilitychange',()=>{if(document.hidden) this.clear()})
    window.addEventListener('keydown',e=>{
      if(e.altKey || e.metaKey || e.ctrlKey || e.isComposing || at('#hud').inert) return
      if(!at('#curtain').hidden || at<HTMLDialogElement>('#panel').open) return
      if(e.code==='KeyT' && !at('#hud').hidden) {
        e.preventDefault()
        if(!e.repeat) {
          toggle()
          // Focus the light source. Tab reaches the first control immediately,
          // without putting an empty focus outline ahead of the arriving light.
          if(this.projection.open) this.trigger.focus({preventScroll:true})
        }
      } else if(e.key==='Escape' && this.projection.open) {
        e.preventDefault()
        this.close()
      }
    })
  }

  label(tr:Translate) {
    this.tr=tr
    this.trigger.replaceChildren(icon('lens'),icon('close'),this.name)
    this.refresh()
  }
  private describe(target:EventTarget|null) {
    const control=target instanceof Element?target.closest('button'):null
    const selected=control && this.panel.contains(control)?control:null
    this.selected=selected
    this.projection.point(selected)
    if(selected) {
      const key=selected.getAttribute('aria-keyshortcuts')
      this.hint.textContent=selected.getAttribute('aria-label')+(key?'  ·  '+key:'')
    } else this.angle()
  }
  private angle() {
    if(!this.projection.open || this.selected || !Number.isFinite(this.pitch)) return
    const pitch=Math.round(this.pitch/radians)
    const sign=pitch<0?'−':pitch>0?'+':''
    const value=this.tr('tilt')+'  '+sign+Math.abs(pitch)+'°'
    if(this.hint.textContent!==value) this.hint.textContent=value
  }
  private refresh() {
    const name=this.tr(this.projection.open?'close':'tray')
    this.trigger.setAttribute('aria-expanded',String(this.projection.open))
    this.name.textContent=name
    this.describe(document.activeElement)
  }
  private open() {
    if(document.pointerLockElement) document.exitPointerLock()
    this.projection.change(true)
    if(this.scope.width!==360) this.scope.width=this.scope.height=360
    this.refresh()
    if(Number.isFinite(this.yaw)) horizon(this.scope,this.yaw,this.pitch)
  }
  close(focus=true) {
    if(!this.projection.open) return
    if(focus && this.panel.contains(document.activeElement)) this.trigger.focus({preventScroll:true})
    this.projection.change(false)
    this.refresh()
  }
  clear() {
    this.projection.clear()
    this.refresh()
  }
  draw(yaw:number,pitch:number) {
    if(this.yaw===yaw && this.pitch===pitch) return
    this.yaw=yaw
    this.pitch=pitch
    this.angle()
    if(this.projection.open) horizon(this.scope,yaw,pitch)
  }
}
