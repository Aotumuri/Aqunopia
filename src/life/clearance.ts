import { clamp, dist2, dot, heading, inclination, length, look, madd, scale, smooth, unit, vec, type Vec } from '../core/math.ts'
import type { WaterSpace } from '../world/solids.ts'
import type { Animal } from './behavior.ts'

// At rest the disc spans two length units. The rear foil remains
// inside the same turning circle. Keep one radius in every direction
// to allow a full bank before choosing the next heading.
export function turningSpace(space:WaterSpace,p:Vec,size:number) {
  let room=Math.min(space.surface-p.y,p.y-space.floor(p.x,p.z))
  for(const body of space.obstacles.horizons) {
    const d2=dist2(p,body.p)
    if(d2<(room+body.radius)**2) room=Math.min(room,Math.sqrt(d2)-body.radius)
  }
  return room-size*1.078
}

export function deepEnough(space:WaterSpace,p:Vec,size:number) {
  if(turningSpace(space,p,size)<13) return false
  const r=.91*size
  for(let i=0;i<8;i++){
    const a=i*Math.PI*.25
    if(p.y-space.floor(p.x+r*Math.sin(a),p.z+r*Math.cos(a))<size*.84) return false
  }
  return true
}

// Evaluate the water ahead on the actual course, before applying the
// angular constraint. A sufficiently early turn keeps the wings clear
// without snapping to an escape vector when a cell becomes visible.
export function bankAway(a:Animal,space:WaterSpace,guide:Vec) {
  const yaw=heading(a.velocity),ahead=look(yaw)
  const left=vec(ahead.z,0,-ahead.x)
  const lead=madd(a.p,ahead,15.7)
  const risk=1-smooth(2.5,19,turningSpace(space,lead,a.size))
  if(!risk) return guide
  const score=(s:number)=>{
    const v=look(yaw-.97*s)
    return turningSpace(space,madd(a.p,v,20),a.size)+5*dot(v,guide)
  }
  const favor=score(1)>score(-1)?1:-1
  const v=madd(guide,left,2.21*favor*risk)
  v.y+=(space.surface-a.p.y>a.size*2?.48:-.48)*risk
  return unit(v)
}

export function slowTurn(a:Animal,target:Vec,dt:number) {
  const previous=heading(a.velocity)
  const delta=heading(target)-previous
  const angle=clamp(Math.atan2(Math.sin(delta),Math.cos(delta)),-.119*dt,.119*dt)
  const prior=inclination(a.velocity)
  const climb=clamp(clamp(inclination(target),-.373,.373)-prior,-.081*dt,.081*dt)
  const before=length(a.velocity)
  const cruise=clamp(Math.max(.663,length(target)),before-.153*dt,before+.196*dt)
  return scale(look(previous+angle,prior+climb),cruise)
}
