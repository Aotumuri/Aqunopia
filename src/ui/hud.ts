import { distance, heading, sub } from '../core/math.ts'
import { sky } from '../world/ocean.ts'
import { ToolRing } from './tool-ring.ts'
import { Instruments } from './instruments.ts'
import { degree } from './scales.ts'
import { at, button, el, tool } from './dom.ts'
import { icon } from './icons.ts'
import type { Label } from './text.ts'
import { nameOf } from './names.ts'
import type { Host, Action } from './actions.ts'

function reading(node:HTMLElement,content:string) {
  if(node.textContent!==content) node.textContent=content
}

function identify(node:HTMLElement,label:string) {
  node.setAttribute('role','group')
  node.setAttribute('aria-label',label)
  node.title=label
}

function press(button:HTMLButtonElement,active:boolean) {
  const value=String(active)
  if(button.getAttribute('aria-pressed')!==value) button.setAttribute('aria-pressed',value)
}

export class Hud {
  host: Host
  root = at('#hud')
  instruments = new Instruments()
  ring: ToolRing
  lampState = at<HTMLButtonElement>('#lightOn')
  pilotState = at<HTMLButtonElement>('#pilotOn')
  private modeName=el('span')
  region = at('#region')
  heading = at('#heading')
  depth = el('span')
  temp = el('span')
  coords = el('span')
  pace = el('span')
  target = at('#target')
  message = at('#message')
  lamp!: HTMLButtonElement
  auto!: HTMLButtonElement
  sound!: HTMLButtonElement
  pause!: HTMLButtonElement
  use!: HTMLButtonElement
  timer = 0
  last = -Infinity
  private night = false
  private automatic = false
  private announcement?: Label

  constructor(host: Host) {
    this.host = host
    this.ring = new ToolRing(host.signal)
    this.build()
    this.root.hidden = false
  }

  build() {
    const {tr,action,options,paused} = this.host
    const prior=Array.from(this.root.querySelectorAll('button')).findIndex(b=>b===document.activeElement)
    document.documentElement.lang = options.language
    if(this.announcement && this.message.textContent) this.message.textContent=tr(this.announcement)
    at('#sea').setAttribute('aria-label',tr('ocean'))
    const bind = (key: Action)=>()=>action(key)
    this.ring.label(tr)
    this.lampState.onclick=bind('lamp')
    this.lampState.replaceChildren(icon('lamp'))
    this.lampState.setAttribute('aria-keyshortcuts','L')
    this.lampState.setAttribute('aria-label',tr('lightsOff'))
    this.pilotState.onclick=bind('auto')
    this.modeName.textContent=tr('auto')
    this.pilotState.replaceChildren(icon('auto'),this.modeName)
    this.pilotState.setAttribute('aria-label',tr('auto')+' · '+tr('manual'))
    this.pilotState.setAttribute('aria-keyshortcuts','R')
    for(const state of [this.pilotState,this.lampState]) state.querySelector('path')!.setAttribute('pathLength','1')
    const brand = at<HTMLButtonElement>('#brand')
    brand.replaceChildren(icon('brand'),el('span','','Aqunopia'),icon('chevron'))
    brand.onclick=bind('worlds')
    brand.title = tr('worlds')+'  ·  B'
    brand.setAttribute('aria-label','Aqunopia · '+tr('worlds'))
    this.sound = tool(options.sound?'sound':'quiet',tr('mute'),bind('mute'),'V')
    this.sound.setAttribute('aria-pressed',String(options.sound))
    this.pause = tool(paused?'play':'pause',tr(paused?'play':'pause'),bind('pause'),'K')
    const utilities = at('#utilities')
    utilities.setAttribute('aria-label',tr('options'))
    utilities.replaceChildren(this.sound,this.pause,tool('hide',tr('hide'),bind('hide'),'H'),
      tool('settings',tr('settings'),bind('settings'),'O'))
    if(document.fullscreenEnabled) utilities.append(tool('fullscreen',tr('fullscreen'),bind('fullscreen')))
    const dock = at('#dock')
    dock.setAttribute('aria-label',tr('tools'))
    this.lamp = button(tr('lamp'),bind('lamp'),'lamp')
    this.auto = button(tr('auto'),bind('auto'),'auto')
    dock.replaceChildren(this.auto,this.lamp,button(tr('map'),bind('map'),'map'),
      button(tr('book'),bind('book'),'book'),button(tr('photo'),bind('photo'),'photo'))
    Array.from(dock.querySelectorAll('button')).forEach((b,i)=>{
      const text=b.textContent!
      b.setAttribute('aria-label',text)
      b.setAttribute('aria-keyshortcuts','RLMJP'[i])
    })
    const key=matchMedia('(pointer: coarse)').matches?'':'F · '
    this.use = button(key+tr('use'),bind('use'),'focus')
    this.use.setAttribute('aria-keyshortcuts','F')
    at('#context').replaceChildren(this.use)
    at('#depth').replaceChildren(this.depth,el('small','','m'))
    identify(at('#depth'),tr('depth'))
    identify(at('.bearing'),tr('azimuth'))
    identify(this.temp,tr('temp'))
    identify(this.coords,tr('position')+' (X / Y / Z)')
    at('#thermo').replaceChildren(icon('thermometer'),this.temp,this.coords)
    const speed = at('.speed')
    identify(speed,tr('pace'))
    const setting=el('div','setting')
    setting.append(el('small','caption',tr('pace')),this.pace,el('small','unit','m/s'))
    speed.replaceChildren(tool('minus',tr('slower'),bind('slower'),'-'),setting,
      tool('plus',tr('faster'),bind('faster'),'+'))
    utilities.append(tool('keys',tr('keys'),bind('keys'),'?'))
    // The attitude instrument displays the selected control and shortcut.
    for(const button of utilities.querySelectorAll('button')) button.removeAttribute('title')
    this.update(performance.now(),true)
    if(prior>=0) this.root.querySelectorAll('button')[prior]?.focus({preventScroll:true})
  }

  dismissHint() {
    if(this.announcement==='start' || this.announcement==='touchStart') this.dismiss(this.announcement)
  }

  dismiss(key:Label) {
    if(this.announcement!==key) return
    clearTimeout(this.timer)
    this.announcement=undefined
    this.message.textContent=''
    const notice=at('#notice')
    if(!notice.childElementCount) notice.textContent=''
  }

  show(key: Label,ms=3300) {
    clearTimeout(this.timer)
    this.announcement=key
    const brief=key==='saved' || key==='recorded' || key==='copied'
    const receipt=at('#receipt'),notice=at('#notice')
    const destination=at<HTMLDialogElement>('#panel').open ? (brief?receipt:notice) : this.message
    receipt.textContent=notice.textContent=this.message.textContent=''
    destination.textContent=this.host.tr(key)
    this.timer=window.setTimeout(()=>{
      // A later manual copy field can take the place of a timed message.
      if(!destination.childElementCount) destination.textContent=''
      this.announcement=undefined
    },ms)
  }

  update(ms: number,force=false) {
    if(this.root.hidden) return
    const {dive:d,options,tr,paused} = this.host
    const {pose,target} = d.world, {p}=pose, mode=d.pilot.mode
    const automatic=!!mode, angle=target?heading(sub(target,p)):null
    const depth=d.depth
    this.ring.draw(pose.yaw,pose.pitch)
    this.instruments.draw(pose.yaw,angle,Math.round(depth*50)/50,pose.speed,this.night)
    reading(this.heading,degree(pose.yaw))
    // Keep the scale moving with the camera. Refresh slower-changing readings
    // together, except for control handoff, which must reach the next frame.
    if(!force && ms-this.last<100 && this.automatic===automatic) return
    if(automatic) this.dismissHint()
    this.automatic=automatic
    this.last=ms
    const daylight=sky(d.world.time).daylight
    this.night=this.night ? daylight<.28 || depth>92 : daylight<.21 || depth>108
    this.root.classList.toggle('night',this.night)
    reading(this.depth,depth.toFixed(1))
    reading(this.region,nameOf(d.climate,options))
    reading(this.temp,d.water.temperature.toFixed(1)+' °C')
    reading(this.coords,[p.x,p.y,p.z].map(x=>Math.round(x)).join('  /  '))
    reading(this.pace,pose.speed.toFixed(pose.speed<1?2:1))
    this.lampState.hidden=!pose.lamp
    this.pilotState.hidden=!automatic
    press(this.lamp,pose.lamp)
    press(this.auto,automatic)
    this.target.hidden=!target && !paused && !mode
    this.target.classList.toggle('navigation',!!target && !paused)
    this.target.classList.toggle('pilot-mode',automatic && !target && !paused)
    if(mode) {
      const label=tr(mode==='depth'?'deep':mode==='revisit'?'follow':mode)
      if(label!==this.modeName.textContent) {
        reading(this.modeName,label)
        this.pilotState.setAttribute('aria-label',tr('auto')+' · '+label+' · '+tr('manual'))
      }
    }
    if(paused) reading(this.target,tr('paused'))
    else if(target && angle!==null) reading(this.target,tr('goal')+'  ·  '+degree(angle)+
      '  ·  '+distance(target,p).toFixed(0)+' m')
    else if(mode) reading(this.target,this.modeName.textContent!)
    at('#context').hidden=paused || !d.layer?.available()
  }
}
