// One clock per requested detail level. Finish the current pair before
// following a more recent arrival. A redraw of the same sample must
// preserve the cut, even if a third tier is queued. A new arrival on a
// stopped clock can settle directly, as can returning to a site.
export function succession(track,frame,time,wanted) {
  if(track.frame===frame) return
  if(track.frame===frame-1 && time===track.time && wanted===track.wanted) {
    track.frame=frame
    return
  }
  track.wanted=wanted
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
