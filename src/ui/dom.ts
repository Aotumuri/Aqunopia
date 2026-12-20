import { icon, type Icon } from './icons.ts'

export const at = <T extends HTMLElement=HTMLElement>(selector: string) => document.querySelector<T>(selector)!
export function el<K extends keyof HTMLElementTagNameMap>(tag: K,cls = '',text = '') {
  const node = document.createElement(tag)
  if(cls) node.className = cls
  if(text) node.textContent = text
  return node
}
export function row(...children: Node[]) {
  const box = el('div','row')
  box.append(...children)
  return box
}
export function button(label: string, run: ()=>void, symbol?: Icon, cls = '') {
  const b = el('button',cls)
  b.type = 'button'
  if(symbol) b.append(icon(symbol))
  b.append(el('span','',label))
  b.onclick = run
  return b
}
export function tool(key: Icon, label: string, run: ()=>void, hotkey = '') {
  const b = el('button','icon')
  b.type = 'button'
  b.setAttribute('aria-label',label)
  if(hotkey) b.setAttribute('aria-keyshortcuts',hotkey)
  b.title = hotkey ? label+'  ·  '+hotkey : label
  b.append(icon(key))
  b.onclick = run
  return b
}
export function field(label: string,input: HTMLElement) {
  const l = el('label','field')
  l.htmlFor = input.id
  l.append(el('span','',label),input)
  return l
}
export function toggle(id: string, label: string, active: boolean, run: (b:boolean)=>void) {
  const box = el('input')
  box.type='checkbox'
  box.id=id
  box.checked=active
  box.onchange=()=>run(box.checked)
  return field(label,box)
}
export function markRange(slider:HTMLInputElement) {
  const span=Number(slider.max)-Number(slider.min)
  const f=span>0?(slider.valueAsNumber-Number(slider.min))/span:0
  slider.style.setProperty('--amount',100*f+'%')
}

export function showReading(slider:HTMLInputElement,out:HTMLElement,reading:string) {
  markRange(slider)
  slider.setAttribute('aria-valuetext',reading)
  out.textContent=reading
}
export function range(id: string,label: string,value:number,min:number,max:number,step:number,
  run:(n:number)=>void,format:(n:number)=>string = String) {
  const slider = el('input')
  slider.type='range'
  slider.id=id
  slider.min=String(min)
  slider.max=String(max)
  slider.step=String(step)
  slider.value=String(value)
  const l = field(label,slider), out = el('span','value')
  out.setAttribute('aria-hidden','true')
  l.append(out)
  showReading(slider,out,format(slider.valueAsNumber))
  slider.oninput=()=>{
    showReading(slider,out,format(slider.valueAsNumber))
    run(slider.valueAsNumber)
  }
  return l
}
export function download(name:string,blob: Blob) {
  const url = URL.createObjectURL(blob)
  const a = el('a')
  a.download = name
  a.href = url
  a.click()
  setTimeout(()=>URL.revokeObjectURL(url),5000)
}
