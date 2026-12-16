import { distance, heading, radians, sub, wrap } from '../core/math.ts'
import { at, button, el, tool } from './dom.ts'
import { icon } from './icons.ts'
import type { Label } from './text.ts'
import { nameOf } from './names.ts'
import type { Host, Action } from './actions.ts'

const degree = (yaw: number) => (Math.round(wrap(yaw/radians,360))%360).toString().padStart(3,'0')+'°'
const directions = ['N','NE','E','SE','S','SW','W','NW']

function compass(canvas: HTMLCanvasElement, yaw: number) {
  const dpr = Math.min(2,window.devicePixelRatio)
  const width = 342, height = 44
  if(canvas.width!==Math.floor(width*dpr)){
    canvas.width = width*dpr
    canvas.height = height*dpr
  }
  const ctx = canvas.getContext('2d')!
  ctx.setTransform(dpr,0,0,dpr,0,0)
  ctx.clearRect(0,0,width,height)
  const x = yaw/radians, start = Math.round(x/5)*5
  ctx.font = '500 11px system-ui'
  ctx.textAlign = 'center'
  for(let i=start-55;i<=start+55;i+=5){
    const dx = (i-x)*3.35
    ctx.globalAlpha = Math.max(0,1-(dx/171)**2)
    ctx.fillStyle = i%15 ? '#c4f6fcaa' : '#e8ffff'
    const pos = Math.round(width*.5+dx)
    ctx.fillRect(pos,21,1,i%15===0 ? 9:4)
    if(i%45===0) ctx.fillText(directions[wrap(i/45,8)],pos,14)
  }
  ctx.globalAlpha = 1
  ctx.fillStyle='#8effe7'
  ctx.beginPath()
  ctx.moveTo(171,28)
  ctx.lineTo(167,36)
  ctx.lineTo(175,36)
  ctx.fill()
}

export class Hud {
  host: Host
  root = at('#hud')
  dial = at<HTMLCanvasElement>('#dial')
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
  facing = NaN
  private automatic = false
  private announcement?: Label

  constructor(host: Host) {
    this.host = host
    this.build()
    this.root.hidden = false
  }

  build() {
    const {tr,action,options,paused} = this.host
    document.documentElement.lang = options.language
    if(this.announcement && this.message.textContent) this.message.textContent=tr(this.announcement)
    at('#sea').setAttribute('aria-label',tr('ocean'))
    const bind = (key: Action)=>()=>action(key)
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
      b.title=text+'  ·  '+'RLMJP'[i]
    })
    this.use = button('F · '+tr('use'),bind('use'),'focus')
    at('#context').replaceChildren(this.use)
    at('#depth').replaceChildren(this.depth,el('small','','m'))
    at('#depth').setAttribute('title',tr('depth'))
    this.temp.title=tr('temp')
    this.coords.title=tr('position')+' (X / Y / Z)'
    at('#thermo').replaceChildren(icon('thermometer'),this.temp,this.coords)
    const speed = el('div','speed')
    speed.append(tool('minus',tr('slower'),bind('slower'),'-'),this.pace,
      el('small','','m/s'),tool('plus',tr('faster'),bind('faster'),'+'))
    speed.title = tr('pace')
    at('.pace').replaceChildren(speed, tool('keys',tr('keys'),bind('keys'),'?'))
    this.update(performance.now(),true)
  }

  show(key: Label,ms=3300) {
    clearTimeout(this.timer)
    this.announcement=key
    const destination = at<HTMLDialogElement>('#panel').open ? at('#notice') : this.message
    at('#notice').textContent = this.message.textContent = ''
    destination.textContent = this.host.tr(key)
    this.timer = window.setTimeout(()=>{destination.textContent='';this.announcement=undefined},ms)
  }

  update(ms: number,force=false) {
    const automatic=!!this.host.dive.pilot.mode
    // A handoff must be visible on the next frame, even at high refresh.
    if(!force && (this.root.hidden || (ms-this.last<100 && this.automatic===automatic))) return
    this.automatic=automatic
    this.last=ms
    const {dive:d,options,tr,paused} = this.host
    const {pose,target} = d.world
    const {p} = pose
    if(this.facing!==pose.yaw) {
      this.facing=pose.yaw
      compass(this.dial,pose.yaw)
      this.heading.textContent=degree(pose.yaw)
    }
    this.depth.textContent=d.depth.toFixed(1)
    this.region.textContent=nameOf(d.climate,options)
    this.temp.textContent=d.water.temperature.toFixed(1)+' °C'
    this.coords.textContent=[p.x,p.y,p.z].map(x=>Math.round(x)).join('  /  ')
    this.pace.textContent=pose.speed.toFixed(pose.speed<1?2:1)
    this.lamp.setAttribute('aria-pressed',String(pose.lamp))
    this.auto.setAttribute('aria-pressed',String(automatic))
    this.target.hidden=!target && !paused
    if(paused) this.target.textContent=tr('paused')
    else if(target) this.target.textContent = tr('goal')+'  ·  '+degree(heading(sub(target,p)))+
      '  ·  '+distance(target,p).toFixed(0)+' m'
    at('#context').hidden=paused || !d.layer?.available()
  }
}
