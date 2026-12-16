import { clamp, length, madd, offset, scale, smooth, sub, unit, vec, type Vec } from '../core/math.ts'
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
