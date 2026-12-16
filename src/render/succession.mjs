// Redrawing one sample must preserve its mask, even with a third tier
// waiting. A fresh arrival on a stopped clock can settle immediately.
export function succession(track,frame,time,wanted,request) {
  if(track.frame===frame) return
  if(track.frame===frame-1 && time===track.time && wanted===track.wanted) {
    track.frame=frame
    return
  }
  const dt=time-track.time
  if(track.frame!==frame-1 || dt<=0 || dt>.25) {
    track.front=track.next=wanted
    track.progress=0
  } else if(track.front!==track.next) {
    // Rewind the same ordered pair on retreat. Swapping the two signs
    // would change *which* pixels are exposed midway through a reversal.
    const direction=wanted===track.front?-1:1
    track.progress+=direction*dt/track.span
    if(track.progress>1-1e-8) track.front=track.next
    if(track.progress<1e-8) track.next=track.front
    if(track.front===track.next) track.progress=0
  }
  if(track.front===track.next && track.front!==wanted) {
    const resident=track.request!==request && wanted===request && track.wanted===track.request
    track.span=resident?.225:.25
    track.next=wanted
  }
  const t=track.progress
  track.cut=t*t*(3-2*t)
  track.frame=frame
  track.time=time
  track.wanted=wanted
  track.request=request
}
