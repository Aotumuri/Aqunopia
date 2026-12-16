// One clock per requested detail level. Finish the current pair before
// following a more recent arrival. Interruption and a stationary clock
// settle immediately, so returning to a site cannot replay an old blend.
export function succession(track,frame,time,wanted) {
  if(track.frame===frame) return
  const span=.25
  if(track.frame!==frame-1 || time<=track.time || time-track.time>span) {
    track.front=track.next=wanted
  } else if(track.front!==track.next && time-track.start>=span) {
    track.front=track.next
  }
  if(track.front===track.next && track.front!==wanted) {
    track.next=wanted
    track.start=time
  }
  const t=track.front===track.next?0:(time-track.start)/span
  track.cut=t*t*(3-2*t)
  track.frame=frame
  track.time=time
}
