import { rotate, shift } from '../explore/motion.ts'
import { at } from './dom.ts'
import { TouchSwim } from './touch.ts'
import { Rudder } from './rudder.ts'
import type { Action, Host } from './actions.ts'

const bindings: Record<string,Action> = {
  KeyL:'lamp',KeyR:'auto',KeyM:'map',KeyJ:'book',KeyP:'photo',KeyN:'record',
  KeyV:'mute',KeyO:'settings',Slash:'keys',KeyH:'hide',KeyB:'worlds',KeyF:'use',
  Minus:'slower',Equal:'faster',KeyK:'pause',BracketRight:'faster',BracketLeft:'slower',
}
const motion = new Set(['KeyW','KeyS','KeyA','KeyD','KeyE','KeyQ','Space','KeyC',
  'ArrowLeft','ArrowRight','ArrowUp','ArrowDown','ShiftRight','ShiftLeft'])

export function input(host: Host, takeOver:()=>void) {
  const canvas = at<HTMLCanvasElement>('#sea')
  const dialog = at<HTMLDialogElement>('#panel')
  const hud = at('#hud')
  const cover = at('#curtain')
  const keys = new Set<string>()
  const touch=new TouchSwim(), rudder=new Rudder(hud)
  const touchFirst=navigator.maxTouchPoints>0 && matchMedia('(pointer: coarse)').matches
  let pointer: number | undefined, down = false, finger=false
  const manual = () => {
    takeOver()
    if(host.dive.pilot.mode) host.dive.pilot.start(null,host.dive.world)
  }
  const releaseFingers = () => { touch.clear(); rudder.clear() }
  const clear = () => { keys.clear(); pointer=undefined; down=false; releaseFingers() }
  window.addEventListener('resize',releaseFingers)
  // Return Space to swimming after a pointer click. Tab and assistive
  // activation still leave focus on the button for repeat activation.
  hud.addEventListener('click',e=>{
    const focus=document.activeElement
    if(e.detail && focus instanceof HTMLButtonElement && hud.contains(focus)) focus.blur()
  },true)
  window.addEventListener('blur',clear)
  window.addEventListener('keyup',e=>keys.delete(e.code))
  window.addEventListener('keydown',e=>{
    if (!cover.hidden || dialog.open || e.ctrlKey || e.metaKey || e.altKey || e.isComposing) return
    if (e.code==='Space' && e.target instanceof HTMLButtonElement) return
    if (motion.has(e.code)) {
      if(host.paused) return
      e.preventDefault()
      if(!e.code.startsWith('Shift')) manual()
      keys.add(e.code)
    }
    if(bindings[e.code] && !e.repeat) {
      e.preventDefault()
      host.action(bindings[e.code])
    }
  })
  canvas.addEventListener('pointerdown',e=>{
    if(e.button!==0 || dialog.open || (host.paused && !hud.hidden)) return
    finger=e.pointerType==='touch'
    if(finger) {
      if(touch.press(e.pointerId,e.clientX,e.clientY,e.clientX<innerWidth/2)) {
        canvas.setPointerCapture(e.pointerId)
        rudder.point(touch)
      }
      return
    }
    pointer=e.pointerId
    down=true
    canvas.setPointerCapture(pointer)
  })
  canvas.addEventListener('pointermove',e=>{
    if(e.pointerType==='touch') {
      const look=touch.move(e.pointerId,e.clientX,e.clientY)
      if(host.paused || dialog.open) return
      if(hud.hidden) rudder.clear()
      else rudder.point(touch)
      if(!look) return
      manual()
      const k=.0051*host.options.sensitivity
      rotate(host.dive.world.pose,look.dx*k,-look.dy*k)
      return
    }
    if (host.paused || dialog.open || (pointer!==e.pointerId && document.pointerLockElement!==canvas)) return
    if (!e.movementX && !e.movementY) return
    down=false
    manual()
    const k = .0032*host.options.sensitivity
    rotate(host.dive.world.pose,e.movementX*k,-e.movementY*k)
  })
  const end=(e:PointerEvent)=>{
    const released=e.type==='pointerup'
    if(e.pointerType==='touch') {
      const tap=touch.release(e.pointerId)
      if(hud.hidden) rudder.clear()
      else rudder.point(touch)
      if(released && tap && hud.hidden && !dialog.open) host.action('hide')
      return
    }
    if (pointer!==e.pointerId) return
    pointer=undefined
    if (released && down && hud.hidden) host.action('hide')
    down=false
  }
  canvas.addEventListener('pointerup',end)
  canvas.addEventListener('pointercancel',end)
  canvas.addEventListener('lostpointercapture',end)
  canvas.addEventListener('dblclick',()=>{
    if(finger || host.paused || dialog.open || !canvas.requestPointerLock) return
    try { canvas.requestPointerLock()?.catch(()=>{}) } catch { /* dragging stays available */ }
  })
  canvas.addEventListener('wheel',e=>{
    if(e.ctrlKey || e.metaKey || dialog.open || host.paused) return
    e.preventDefault()
    shift(host.dive.world.pose,-Math.sign(e.deltaY)*.168)
  },{passive:false})
  return {keys,clear,swim:touch.thrust,touchFirst}
}
