import { rotate, shift } from '../explore/motion.ts'
import { at } from './dom.ts'
import type { Action, Host } from './actions.ts'

const bindings: Record<string,Action> = {
  KeyL:'lamp',KeyR:'auto',KeyM:'map',KeyJ:'book',KeyP:'photo',KeyN:'record',
  KeyV:'mute',KeyO:'settings',Slash:'keys',KeyH:'hide',KeyB:'worlds',KeyF:'use',
  Minus:'slower',Equal:'faster',KeyK:'pause',BracketRight:'faster',BracketLeft:'slower',
}
const motion = new Set(['KeyW','KeyS','KeyA','KeyD','KeyE','KeyQ','Space','KeyC',
  'ArrowLeft','ArrowRight','ArrowUp','ArrowDown','ShiftRight','ShiftLeft'])

export function input(host: Host) {
  const canvas = at<HTMLCanvasElement>('#sea')
  const dialog = at<HTMLDialogElement>('#panel')
  const hud = at('#hud')
  const cover = at('#curtain')
  const keys = new Set<string>()
  let pointer: number | undefined, down = false
  const manual = () => {
    if(host.dive.pilot.mode) host.dive.pilot.start(null,host.dive.world)
  }
  const clear = () => { keys.clear(); pointer=undefined; down=false }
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
    pointer=e.pointerId
    down=true
    canvas.setPointerCapture(pointer)
  })
  canvas.addEventListener('pointermove',e=>{
    if (host.paused || dialog.open || (pointer!==e.pointerId && document.pointerLockElement!==canvas)) return
    if (!e.movementX && !e.movementY) return
    down=false
    manual()
    const k = .0032*host.options.sensitivity
    rotate(host.dive.world.pose,e.movementX*k,-e.movementY*k)
  })
  canvas.addEventListener('pointerup',e=>{
    if (pointer!==e.pointerId) return
    pointer=undefined
    if (down && hud.hidden) host.action('hide')
    down=false
  })
  canvas.addEventListener('pointercancel',clear)
  canvas.addEventListener('dblclick',()=>{
    if(host.paused || dialog.open || !canvas.requestPointerLock) return
    try { canvas.requestPointerLock()?.catch(()=>{}) } catch { /* dragging stays available */ }
  })
  canvas.addEventListener('wheel',e=>{
    if(e.ctrlKey || e.metaKey || dialog.open || host.paused) return
    e.preventDefault()
    shift(host.dive.world.pose,-Math.sign(e.deltaY)*.168)
  },{passive:false})
  return {keys,clear}
}
