import { grip, turn, type ChartView, type ChartFrame } from '../explore/projection.ts'

interface Point { x:number, y:number }
interface Contact extends Point { moved:boolean }

function pair(a:Point,b:Point) {
  return {x:(a.x+b.x)/2,y:(a.y+b.y)/2,span:Math.max(14,Math.hypot(a.x-b.x,a.y-b.y))}
}

interface Actions {
  plane:()=>ChartFrame
  draw:()=>void
  pick:(x:number,y:number,radius:number)=>void
  recenter:()=>void
}

export function gestures(canvas:HTMLCanvasElement,v:ChartView,actions:Actions) {
  const {plane,draw,pick,recenter}=actions
  const fingers=new Map<number,Contact>()
  function local(e:MouseEvent) {
    const r=canvas.getBoundingClientRect()
    return {x:e.clientX-r.left-r.width/2,y:e.clientY-r.top-r.height/2}
  }
  const ratio=()=>plane().width/canvas.clientWidth
  canvas.onwheel=e=>{
    if(e.metaKey || e.ctrlKey || e.altKey || !e.deltaY) return
    e.preventDefault()
    const p=local(e),scale=ratio()
    const step=e.deltaMode?Math.sign(e.deltaY)*78:Math.max(-90,Math.min(90,e.deltaY))
    grip(v,Math.exp(-step*.0019),p.x*scale,p.y*scale)
    draw()
  }
  canvas.onpointerdown=e=>{
    if(e.button!==0 || fingers.size===2) return
    canvas.setPointerCapture(e.pointerId)
    fingers.set(e.pointerId,{...local(e),moved:!!fingers.size})
    if(fingers.size===2) for(const p of fingers.values()) p.moved=true
  }
  canvas.onpointermove=e=>{
    const old=fingers.get(e.pointerId)
    if(!old) return
    const p=local(e)
    const dx=p.x-old.x,dy=p.y-old.y
    if(!old.moved && Math.hypot(dx,dy)<5) return
    const scale=ratio()
    if(fingers.size===2) {
      const other=Array.from(fingers.values()).find(q=>q!==old)!
      const a=pair(old,other),b=pair(p,other)
      grip(v,b.span/a.span,a.x*scale,a.y*scale,b.x*scale,b.y*scale)
    } else {
      const d=v.volume?1:scale
      turn(v,dx*d,dy*d)
    }
    fingers.set(e.pointerId,{...p,moved:true})
    draw()
  }
  const end=(e:PointerEvent)=>{
    const old=fingers.get(e.pointerId)
    fingers.delete(e.pointerId)
    if(!old || old.moved || e.type!=='pointerup') return
    const p=local(e),scale=ratio(),f=plane()
    if(Math.hypot(old.x-p.x,old.y-p.y)>=5) return
    pick(f.width/2+p.x*scale,f.height/2+p.y*scale,(e.pointerType==='touch'?15:11)*scale)
  }
  canvas.onpointerup=end
  canvas.onpointercancel=end
  canvas.onlostpointercapture=end
  canvas.onkeydown=e=>{
    if(e.ctrlKey || e.metaKey || e.altKey || e.isComposing) return
    const d=(e.shiftKey?69:19)*(v.volume?1:ratio())
    switch(e.key) {
      case 'ArrowUp': turn(v,0,d); break
      case 'ArrowDown': turn(v,0,-d); break
      case 'ArrowLeft': turn(v,d,0); break
      case 'ArrowRight': turn(v,-d,0); break
      case 'Home': e.preventDefault();recenter();return
      case '+':case '=': grip(v,1.5); break
      case '-': grip(v,1/1.5); break
      case 'Enter': pick(plane().width/2,plane().height/2,17*ratio()); break
      default:return
    }
    e.preventDefault()
    draw()
  }
}
