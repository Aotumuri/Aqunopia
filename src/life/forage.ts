import { clamp, dot, length, madd, offset, scale, smooth, sub, unit, vec, type Vec } from '../core/math.ts'
import type { Animal, Conditions } from './behavior.ts'

// A short feeding excursion from the same shelter. The shoal faces
// into the flow while individual pickers dart at drifting particles.
// A threat contracts the group and brings it down towards the branches.
export function feed(a:Animal,c:Conditions) {
  const shelter=a.nest.p
  const flow=unit(c.drift),across=vec(-flow.z,0,flow.x)
  const wave=c.time*.716+a.nest.phase
  const ready=.5+.5*Math.sin(c.time*5.91+a.phase*2.39)
  const alert=smooth(.034,.51,a.danger)
  const dart=smooth(.82,.982,ready)*(1.-alert)
  const current=clamp(length(c.drift)*3)
  const reach=(.47+.42*Math.sin(wave))*(1.-.71*alert)
  const range=madd(shelter,flow,-(reach+.244*dart)*current)
  const target=madd(range,across,Math.sin(wave*.77+a.phase)*(.38-.246*alert))
  target.y+=.134*Math.sin(wave+a.phase)+.277*dart-.42*alert
  const aim=sub(target,a.p)
  const station=scale(aim,1.64+.88*alert)
  return madd(station,flow,-.286*current)
}

export function feedingEffort(a:Animal,c:Conditions) {
  const cycle=Math.sin(c.time*5.91+a.phase*2.39)
  const dart=smooth(.673,.966,.5+.5*cycle)
  const offStation=length(sub(a.p,a.nest.p))
  const returnTrip=smooth(1.21,2.12,offStation)
  const alert=smooth(.028,.37,a.danger)
  return (.63+.92*dart)*(1.-.66*alert)+.91*alert+.51*returnTrip
}

// Pick from the substrate intermittently. At the bottom the ordinary
// obstacle probes retain priority over the foraging target.
export function inspect(a:Animal,c:Conditions,route:Vec) {
  const wave=c.time*.912+a.phase
  const approach=smooth(.217,.912,Math.sin(wave))*(1.-smooth(.01,.14,a.danger))
  if(approach<.014) return route
  const ahead=madd(a.p,unit(route),.58)
  const bed=c.space.floor(ahead.x,ahead.z)
  const reach=bed+a.size*.81
  const lift=clamp((reach-a.p.y)*1.1,-.93,.684)
  return offset(scale(route,1.-.26*approach),0,lift*approach,0)
}

// A tangential or retreating observer gives little looming cue. A
// head-on advance increases both the early response and its urgency.
// Proximity to the actual camera remains a separate hard constraint.
function alertness(a:Animal,observer:Vec|undefined,away:Vec,d:number) {
  const small=a.kind==='chromis'
  const close=observer?Math.max(0,dot(observer,away)):0
  const passing=observer?length(observer):0
  const looming=(close+.073*passing)/Math.max(.16,d*d+.12)
  const rush=smooth(.162,1.107,looming)
  const reach=.39+a.radius
  const free=Math.max(0,d-reach)
  const margin=(small?.389:.274)+a.size*.79+.094*Math.sin(a.phase)
  const contact=1.-smooth(0,margin,free)
  const advance=smooth(.167,1.04,close)
  const raised=Math.max(rush,.37*advance)
  const extent=margin+.417+2.34*raised
  const risk=1.-smooth(0,extent,free)
  const danger=Math.max(.19*contact,risk*(.053+.879*rush))
  const force=2.3*contact*contact+risk*(.381+4.72*rush)
  return {danger,force}
}

// Predict a crossing of the camera path and commit to one side. A
// short burst has a release phase so a turn by the observer cannot
// flip the fish between port and starboard on consecutive steps.
function startle(a:Animal,c:Conditions,away:Vec,d:number) {
  const v=c.observer
  if(a.escape && c.time>=a.escape.start+.54) a.escape=undefined
  if(!v || (a.escape && c.time<a.escape.start+.477)) return
  const closing=dot(v,away)
  if(closing<.76 || d>.67+(.636+.089*Math.sin(a.phase))*closing) return
  const axis=unit(v)
  const drift=madd(scale(away,d),a.velocity,.216)
  let side=madd(drift,axis,-dot(drift,axis))
  const miss=length(side)
  if(miss>.57+a.radius) return
  if(miss<.015) {
    const sign=Math.sin(a.phase)<0?1:-1
    side=Math.abs(axis.y)>.92?vec(sign,0,0):vec(-axis.z*sign,0,axis.x*sign)
  }
  const direction=unit(madd(unit(side),away,.47))
  a.escape={direction,start:c.time}
}

export function evade(a:Animal,c:Conditions,away:Vec,d:number,force:Vec) {
  const alert=alertness(a,c.observer,away,d)
  a.danger=Math.max(a.danger,alert.danger)
  startle(a,c,away,d)
  const effort=burst(a,c.time)
  if(effort && a.escape) {
    a.danger=Math.max(a.danger,.82*effort)
    return madd(force,a.escape.direction,2.97*effort)
  }
  return madd(force,away,alert.force)
}

export function burst(a:Animal,time:number) {
  return a.escape ? 1.-smooth(.307,.54,time-a.escape.start) : 0
}
