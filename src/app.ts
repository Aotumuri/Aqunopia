import { Dive } from './explore/dive.ts'
import type { Composition } from './explore/layer.ts'
import { shift } from './explore/motion.ts'
import { FrameQueue } from './render/pacing.ts'
import { Adaptive } from './render/quality.ts'
import { Renderer } from './render/renderer.ts'
import { Soundscape } from './sound.ts'
import { opening } from './state/open.ts'
import { loadOptions, remember } from './state/preferences.ts'
import type { Options, Session } from './state/session.ts'
import type { Album } from './state/validate.ts'
import { Shelf } from './state/store.ts'
import type { Exposure } from './ui/sequence.ts'
import type { Action, Host } from './ui/actions.ts'
import { curtain, snapshot } from './ui/curtain.ts'
import { at } from './ui/dom.ts'
import { Hud } from './ui/hud.ts'
import { watchInvitations } from './ui/invitation.ts'
import { input } from './ui/input.ts'
import { observe } from './ui/journal.ts'
import { present } from './ui/panels.ts'
import { translator, type Label, type Translate } from './ui/text.ts'

export class App implements Host {
  composition: Composition
  r: Renderer
  shelf: Shelf
  options: Options
  tr: Translate
  dive: Dive
  hud: Hud
  controls: ReturnType<typeof input>
  adaptive = new Adaptive()
  dialog = at<HTMLDialogElement>('#panel')
  audio?: Soundscape
  paused = false
  private blocked = false
  private switching = false
  private queue:FrameQueue
  private frame = 0
  private preview = 0
  private lastEdit = -Infinity
  private editStart = 0
  private last = 0
  private nextSave = 0
  private nextSound = 0

  constructor(c: Composition,s: Shelf,o: Options,dive: Dive) {
    this.composition=c
    this.shelf=s
    this.options=o
    this.tr=translator(o)
    this.r=dive.r
    this.queue=new FrameQueue(this.r.gl)
    this.dive=dive
    this.hud=new Hud(this)
    this.controls=input(this,()=>this.hud.dismissHint())
    this.bind()
    watchInvitations(this,this.dialog)
    this.draw()
    at('#curtain').hidden=true
    this.resume()
  }

  private get active() {
    return !this.blocked && !this.dialog.open && !this.paused && !this.switching && !document.hidden
  }

  private bind() {
    this.dialog.addEventListener('close',()=>{
      if(this.dialog.open) return
      at('#content').replaceChildren()
      this.controls.clear()
      if(!this.blocked) {
        this.hud.update(performance.now(),true)
        void this.save()
        this.resume()
      }
    })
    const leave=()=>{
      this.stop(true)
      void this.save()
    }
    document.addEventListener('visibilitychange',()=>document.hidden ? leave() : this.resume())
    window.addEventListener('pagehide',leave)
    window.addEventListener('pageshow',()=>this.resume())
    window.addEventListener('resize',()=>{ if(!this.active && !this.blocked) this.draw() })
    this.r.canvas.addEventListener('webglcontextlost',e=>{
      e.preventDefault()
      this.blocked=true
      leave()
      if(this.dialog.open) this.dialog.close()
      curtain(this.tr,'restore',()=>location.reload(),'failed')
    })
  }

  private stop(silent=false) {
    cancelAnimationFrame(this.frame)
    this.frame=this.last=0
    this.queue.reset()
    this.controls.clear()
    if(document.pointerLockElement) document.exitPointerLock()
    void this.sound(silent)
  }

  private resume() {
    if(!this.active || this.frame) {
      if(this.dialog.open && !document.hidden) void this.sound()
      return
    }
    this.last=0
    this.frame=requestAnimationFrame(this.tick)
    void this.sound()
  }

  signal=(seq:Exposure|null)=>{ void this.sound(false,seq) }

  private async sound(silent=false,seq?:Exposure|null) {
    const quiet=silent || document.hidden || this.blocked || this.switching
    const mode=quiet?'silent':this.active?'explore':this.dialog.open && !this.paused?'read':'pause'
    try { await this.audio?.listen(this.options,mode,seq) }
    catch {
      this.options.sound=false
      document.querySelector('label[for=sound]')?.dispatchEvent(new Event('quiet'))
      this.hud.build()
      this.tell('unmuteFailed')
    }
  }

  private tick=(ms: number)=>{
    this.frame=0
    if(!this.active) return
    const elapsed=this.last ? ms-this.last : 0
    this.last=ms
    const d=this.dive
    let left=Math.min(.2,elapsed/1000)
    while(left>0) {
      const dt=Math.min(left,1/30)
      d.step(dt,this.controls.keys,this.options,this.controls.swim)
      left-=dt
    }
    if(d.pilot.arrived) {
      d.pilot.arrived=false
      this.tell('reached')
    }
    const interval=this.queue.begin(elapsed)
    if(interval!==undefined) {
      if(this.options.tier==='auto') this.adaptive.frame(interval,Math.min(innerWidth,innerHeight))
      this.draw()
      this.queue.submitted()
    }
    if(ms>=this.nextSound && this.audio && this.options.sound && this.options.volume>0) {
      this.audio.update({p:d.position,yaw:d.world.pose.yaw,time:d.world.time,water:d.water,
        velocity:d.motion.speed,animals:d.life.animals,sounds:d.layer?.sounds()??[]},this.options)
      this.nextSound=ms+95
    }
    if(ms>=this.nextSave) void this.save()
    this.frame=requestAnimationFrame(this.tick)
  }

  private draw() {
    this.dive.draw(this.quality(),this.options)
    this.hud.update(performance.now())
  }

  tell=(key: Label)=>this.hud.show(key)

  quality=()=>this.adaptive.quality(this.options)

  // Let a burst settle for 32 ms before the first ocean preview. After
  // 64 ms keep drawing through a sustained scrub. Scales update on input.
  private paintPreview=(ms:number)=>{
    this.preview=0
    if(this.active || document.hidden || this.blocked || this.switching) return
    if(ms-this.lastEdit<32 && ms-this.editStart<64) {
      this.preview=requestAnimationFrame(this.paintPreview)
      return
    }
    this.draw()
  }

  configure=(option:keyof Options)=>{
    remember(this.options)
    if(option==='sound' || option==='language') this.hud.build()
    switch(option) {
      case 'tier': case 'tuning': case 'fov': case 'gentle': {
        const now=performance.now()
        if(now-this.lastEdit>64) this.editStart=now
        this.lastEdit=now
        if(!this.preview) this.preview=requestAnimationFrame(this.paintPreview)
        break
      }
      case 'sound': case 'water': case 'voices': case 'score':
      case 'effects': case 'cues': case 'volume':
        void this.sound()
    }
  }

  save=async()=>{
    this.nextSave=performance.now()+12000
    const world=this.dive.world,id=world.id
    try {
      const saved=await this.shelf.save(world)
      if(world.id!==id) this.hud.show('separate',6500)
      return saved
    } catch { this.tell('saveFailed'); return false }
  }

  switchWorld=async(world: Session, images: Album={})=>{
    if(this.switching || this.blocked) return
    this.switching=true
    this.stop()
    let candidate: Dive|undefined
    try {
      if(!await this.save() && this.shelf.db) return
      candidate=new Dive(this.r,world,this.composition)
      await candidate.prepare()
      const copy=await this.shelf.enter(candidate.world,images)
      this.dive.dispose()
      this.dive=candidate
      candidate=undefined
      this.paused=false
      this.hud.build()
      this.draw()
      this.dialog.close()
      if(copy) this.hud.show('separate',6500)
    } finally {
      candidate?.dispose()
      this.switching=false
      this.resume()
    }
  }

  private rest() {
    this.blocked=true
    this.stop()
    const veil=at('.veil')
    veil.hidden=false
    this.r.canvas.inert=this.hud.root.inert=true
    void this.save().then(saved=>{
      curtain(this.tr,'cover',()=>{
        at('#curtain').hidden=veil.hidden=true
        this.controls.clear()
        this.r.canvas.inert=this.hud.root.inert=false
        this.r.canvas.focus({preventScroll:true})
        this.blocked=false
        this.resume()
      },saved?undefined:this.shelf.db?'saveFailed':'localOnly')
    })
  }

  action=(key: Action)=>{
    if(this.blocked || this.switching) return
    const d=this.dive, pose=d.world.pose
    if(key==='hide') this.hud.ring.clear()
    else if(!['lamp','mute','pause','fullscreen'].includes(key)) this.hud.ring.close()
    switch(key) {
      case 'auto':
        if(d.pilot.mode) { d.pilot.start(null,d.world); break }
        present(this,'auto')
        this.stop()
        return
      case 'settings': case 'book': case 'worlds': case 'keys': case 'map':
        present(this,key)
        this.stop()
        return
      case 'pause':
        this.paused=!this.paused
        this.hud.build()
        if(this.paused) {
          if(this.queue.held) this.draw()
          this.stop()
          void this.save()
        }
        else this.resume()
        return
      case 'mute':
        this.options.sound=!this.options.sound
        if(this.options.sound) this.hud.dismiss('unmuteFailed')
        try { if(this.options.sound) this.audio??=new Soundscape() }
        catch { this.options.sound=false; this.tell('unmuteFailed') }
        this.configure('sound')
        return
      case 'hide':
        // Toggling a paused display must not advance progressive scene work.
        this.hud.root.hidden=!this.hud.root.hidden
        this.hud.update(performance.now(),true)
        return
      case 'lamp': pose.lamp=!pose.lamp; break
      case 'faster': case 'slower': shift(pose,key==='faster'?.19:-.19); break
      case 'fullscreen':
        void (document.fullscreenElement ? document.exitFullscreen()
          : document.documentElement.requestFullscreen()).catch(()=>this.tell('failed'))
        break
      case 'photo':
        this.draw()
        observe(this,snapshot(this.r.canvas))
        return
      case 'record':
        present(this,'book',observe(this))
        this.stop()
        return
      case 'use':
        if(this.paused || !d.layer?.available()) return
        if(d.interact()?.suspend) { this.rest(); return }
        void this.save()
        break
    }
    this.hud.update(performance.now(),true)
    if(!this.active) this.draw()
  }
}

export async function start(c: Composition) {
  const options=loadOptions()
  const shelf=new Shelf(c.edition)
  const tr=translator(options)
  document.documentElement.lang=options.language
  at('progress').setAttribute('aria-label',tr('waiting'))
  try {
    await shelf.open()
    const {world,warning}=await opening(shelf,location.hash)
    const dive=new Dive(new Renderer(at('#sea')),world,c)
    await dive.prepare()
    const copy=await shelf.enter(world,{},false)
    const app=new App(c,shelf,options,dive)
    if(location.hash) {
      try { history.replaceState(null,'',location.href.split('#')[0]) }
      catch { /* The browser may restrict file URLs. */ }
    }
    if(copy) app.hud.show('separate',6500)
    else if(warning || !world.time) app.hud.show(warning??(app.controls.touchFirst?'touchStart':'start'),6500)
    return app
  } catch(err) {
    curtain(tr,'retry',()=>location.reload(),err instanceof Error && err.message==='WebGL 2'?'unsupported':'failed')
  }
}
