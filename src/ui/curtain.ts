import { at, button, el } from './dom.ts'
import type { Label, Translate } from './text.ts'

export function curtain(tr: Translate, key: Label, run: ()=>void, reason?: Label) {
  const panel=at('#curtain')
  const control=button(tr(key),run,'wave','primary')
  panel.replaceChildren(el('h2','','Aqunopia'))
  if(reason) panel.append(el('p','',tr(reason)))
  panel.append(control)
  panel.hidden=false
  control.focus()
}

// Capture in the draw task. Keep the image small enough for the portable archive.
export function snapshot(canvas: HTMLCanvasElement) {
  const target=el('canvas')
  const scale=Math.min(1,2560/Math.max(canvas.width,canvas.height))
  target.width=Math.max(1,Math.round(canvas.width*scale))
  target.height=Math.max(1,Math.round(canvas.height*scale))
  target.getContext('2d')!.drawImage(canvas,0,0,target.width,target.height)
  return target.toDataURL('image/jpeg',.91)
}
