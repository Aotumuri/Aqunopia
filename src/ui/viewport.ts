// When an on-screen keyboard reduces only the visual viewport, keep the
// original layout viewport and the ocean render targets. Let browser zoom
// pan naturally over the sheet without chasing the magnified region.
export function fitSheet(panel:HTMLDialogElement) {
  const v=window.visualViewport
  const adjust=v && Math.abs(v.scale-1)<.01 && v.height<innerHeight-1
  const height=adjust?v.height:innerHeight
  const top=adjust?Math.max(0,Math.min(innerHeight-height,v.offsetTop)):0
  panel.style.setProperty('--view-height',adjust?height+'px':'')
  panel.style.setProperty('--view-top',adjust?top+'px':'')
  panel.style.setProperty('--view-bottom',adjust?(innerHeight-height-top)+'px':'')
  panel.toggleAttribute('data-shallow',height<274)
}

// Keep a text caret clear of both title and lower scroll mask. Called on
// changes of available space and any remaining native focus scroll.
export function revealWriting(body:HTMLElement) {
  if(Math.abs((window.visualViewport?.scale??1)-1)>=.01) return
  const field=document.activeElement
  if(!field || !body.contains(field) || !field.matches('textarea,input:not([type=range],[type=checkbox],[type=file])'))
    return
  const page=body.getBoundingClientRect(),box=field.getBoundingClientRect()
  const free=page.height-box.height
  if(free<0) return
  const head=Math.min(12,free*.5)
  const foot=page.height<124?head:Math.min(37,free-head)
  if(box.top<page.top+head) body.scrollTop+=box.top-page.top-head
  else if(box.bottom>page.bottom-foot) body.scrollTop+=box.bottom-page.bottom+foot
}

// Native focus scrolling can carry on after the keyboard has resized
// the page. Guard only the settling interval, never manual scroll.
export function watchWriting(panel:HTMLDialogElement,body:HTMLElement,resize:()=>void) {
  let through=0
  const release=()=>{ through=0 }
  const adjust=()=>{
    if(!panel.open) return
    fitSheet(panel)
    through=body.contains(document.activeElement)?performance.now()+360:0
    resize()
  }
  body.addEventListener('scroll',()=>{
    if(performance.now()<through) revealWriting(body)
  },{passive:true})
  panel.addEventListener('focusout',release)
  panel.addEventListener('touchmove',release,{passive:true})
  panel.addEventListener('close',release)
  window.addEventListener('resize',adjust)
  window.visualViewport?.addEventListener('resize',adjust)
  window.visualViewport?.addEventListener('scroll',adjust)
  return release
}
