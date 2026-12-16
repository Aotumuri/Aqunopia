import { add, clamp, dist2, dot, ease, heading, inclination, length, lerp, look, madd, offset, scale, smooth, sub, unit, vec, type Vec } from '../core/math.ts'
import { free, sweep, type WaterSpace } from '../world/solids.ts'
import { bankAway, slowTurn } from './clearance.ts'
import { cruise, tailRate } from './sleeper.ts'
import { burst, evade, feed, feedingEffort, inspect } from './forage.ts'
import { finRate } from './pectoral.ts'
import { flipperRate } from './paddling.ts'
import { drive, pace } from './pulse.ts'
import { species, type SpeciesKey } from './species.ts'
import { envelope, turningRadius, type Nest } from './habitats.ts'

export interface Animal {
  key: string
  kind: SpeciesKey
  size: number
  p: Vec
  velocity: Vec
  nest: Nest
  phase: number
  beat: number
  bank: number
  attitude?: {yaw:number,effort:number}
  tone: number
  radius: number
  danger: number
  born: number
  next: Vec
  escape?: {direction:Vec,start:number}
  prey?: Animal
  lastMeal: number
}

export interface Conditions {
  space: WaterSpace
  eye: Vec
  drift: Vec
  sun: number
  time: number
  gentle: boolean
  observer?: Vec
}

function patrol(a: Animal, c: Conditions) {
  const {nest:n} = a, type = species[a.kind]
  if(a.kind==='chromis') return feed(a,c)
  const rhythm = c.time*.115 + n.phase*.29
  const route = n.heading + Math.sin(rhythm)*.83
  const range = a.kind==='anthias' ? 1.82 : type.manner==='pass' ? Math.max(9,a.size*2) : type.manner==='graze'? 2.3:6
  const excursion = Math.sin(c.time*type.speed/range)
  const target = madd(n.p,look(route),range*excursion)
  target.y += Math.sin(rhythm+a.phase*.16)*Math.min(1.45,range*.14)
  const guide = sub(target,a.p)
  const bearing = look(route+Math.sin(a.phase+c.time*.48)*.27,.06*Math.sin(a.phase+c.time*.7))
  const force=add(scale(guide,1/(3+n.spread)),scale(bearing,.71*Math.cos(c.time*type.speed/range)))
  return a.kind==='wrasse'?inspect(a,c,force):force
}

// Project only closing neighbours to their closest approach. The
// transverse component sends a crossing pair past one another before
// normal radial separation takes over. Parallel mates keep formation.
function crossing(a:Animal,b:Animal,avoid:Vec,away:Vec,d:number,gap:number) {
  const relative=sub(a.velocity,b.velocity)
  const closing=-dot(away,relative)
  if(closing<=.014) return avoid
  const ahead=Math.min(0.361,d*closing/dot(relative,relative))
  const future=madd(sub(a.p,b.p),relative,ahead)
  const miss=length(future)
  const risk=smooth(1.113*gap,.264*gap,miss)*smooth(.014,.906,closing)
  if(!risk) return avoid
  const pass=madd(away,future,1.04/Math.max(.181,miss))
  return madd(avoid,pass,2.25*risk)
}

function neighbors(a: Animal, near: readonly Animal[], t: number) {
  const type = species[a.kind], range = Math.max(2.2,a.size*4)
  let avoid = vec(), match = vec(), center = vec(), n = 0, best = 81
  a.prey = undefined
  for (const b of near) {
    if (a===b) continue
    const d2 = dist2(a.p,b.p)
    if (d2<1e-9 || d2>100) continue
    const d = Math.sqrt(d2)
    const away = scale(sub(a.p,b.p),1/d)
    const gap = Math.min(5,(a.radius+b.radius)*2.03)
    if (d<gap) avoid = madd(avoid,away,(gap-d)*3.2/gap)
    if (a.nest.key===b.nest.key && d<range) {
      if((a.kind==='jack'||a.kind==='wrasse'||a.kind==='chromis') && d<gap*2.1) {
        avoid=crossing(a,b,avoid,away,d,gap)
      }
      match = add(match,b.velocity)
      center = add(center,b.p)
      n++
    }
    if (species[b.kind].manner==='hunt' && b.size>a.size*1.65 && d<5.6) {
      avoid = madd(avoid,away,1.98*(1-d/5.6))
      a.danger = Math.max(a.danger,1-d/5.6)
    }
    if (type.manner==='hunt' && t-a.lastMeal>31 && b.size<a.size*.48 && d2<best) {
      best = d2
      a.prey = b
    }
  }
  let force = avoid
  if (n) {
    const school = add(scale(unit(match),.64),scale(sub(scale(center,1/n),a.p),.51))
    force = madd(force,school,type.school)
  }
  if (a.prey) force = madd(force,unit(sub(a.prey.p,a.p)),1.32)
  return force
}

function react(a: Animal,c: Conditions, force: Vec) {
  const {manner} = species[a.kind]
  const delta = sub(a.p,c.eye)
  const d = length(delta)
  if(a.kind==='chromis' || a.kind==='wrasse') {
    if(d>4.6) return force
    const away=d<1e-6?look(a.phase):scale(delta,1/d)
    return evade(a,c,away,d,force)
  }
  const safe = a.radius+.64
  const shy = manner==='shy' || manner==='graze'
  const range = safe+(shy?2.19:.73)
  if (d<range) {
    a.danger = Math.max(a.danger,1-d/range)
    const away = d<1e-6 ? look(a.phase) : scale(delta,1/d)
    return madd(force,away,(range-d)*4.7/range)
  }
  if (manner==='bold' && d<6.1) return madd(force,unit(delta),-.34)
  if (!c.gentle && manner==='hunt' && d<11 && d>3.7 && Math.sin(c.time*.19+a.phase)>.1)
    return madd(force,unit(delta),-.91)
  return force
}

function feeler(a: Animal,c: Conditions,direction: Vec) {
  const r = turningRadius(a.kind,a.size)
  const center=envelope(a.p,a.kind,a.size)
  const at = madd(center,direction,.315+r+species[a.kind].speed*.74)
  if (free(c.space,at,r+.13)) return direction
  const room = c.space.surface-a.p.y
  const left = vec(-direction.z,.24,direction.x)
  const rise = room>2*r+1 ? 1 : -.45
  for (const candidate of [offset(direction,0,rise*1.83,0),left,scale(left,-1),scale(direction,-1)]) {
    const v = unit(candidate)
    if (free(c.space,madd(center,v,r+.62),r)) return v
  }
  return unit(sub(a.nest.p,a.p))
}

// A ray's wings can span twice its body length. Probe the swept volume
// on the current course before a distant steering target can turn the disc.
function flight(a: Animal,c: Conditions,direction: Vec) {
  const axis=look(heading(a.velocity)),wing=vec(-axis.z,0,axis.x)
  const {space}=c
  const s=a.size
  let drift=0,lift=0
  const room=space.surface-a.p.y
  for(const lead of [-.26,.36,.79]) {
    const center=madd(a.p,axis,lead*s)
    for(const side of [-1,1]) {
      const p=madd(center,wing,side*s*.791)
      const bottom=space.floor(p.x,p.z)
      const clearance=Math.min(space.obstacles.clearance(p),p.y-bottom)
      if(clearance>.6*s) continue
      const risk=clamp(1.86-clearance/(.44*s))
      if(room>s*.743 && free(space,offset(p,0,s*.66,0),s*.38)) lift=Math.max(lift,risk)
      drift-=side*risk*.81
    }
  }
  const result=madd(direction,wing,clamp(drift,-1.3,1.3))
  result.y=Math.max(direction.y,lift>0?.8*lift:-1)
  if(room<s*.92) result.y=Math.min(result.y,(room/s-.74)*1.93)
  return unit(result)
}

export function steer(a: Animal, near: readonly Animal[], c: Conditions, dt: number) {
  const type = species[a.kind]
  a.danger *= Math.exp(-dt*1.61)
  const quiet = clamp(.52+.48*type.activity*c.sun)
  const work = a.kind==='sleeper' ? .47+.655*quiet+.063*Math.sin(c.time*.193+a.phase) : .43+.56*quiet
  let force = add(patrol(a,c),neighbors(a,near,c.time))
  force = react(a,c,force)
  const guide = feeler(a,c,unit(force))
  const direction = a.kind==='veil' ? bankAway(a,c.space,guide)
    : a.kind==='ray' ? flight(a,c,guide) : guide
  // Intermittent effort, staggered across the school. A startled fish
  // abandons its short glide and commits to the escape stroke.
  const glide=a.kind==='silver'||a.kind==='anthias'||a.kind==='jack'
  const coast=glide ? .46*smooth(.19,.89,Math.sin(a.phase+c.time*2.23))*
    (1-smooth(.01,.31,a.danger)) : 0
  const pulse = type.manner==='drift' ? drive(a.beat) :
    a.kind==='chromis' ? feedingEffort(a,c) : 1-coast
  const speed = type.speed*work*pulse*(1+a.danger*2.24+(a.prey?.p ? .38 : 0))
  // A fast start adds a short impulse to the ordinary cruising speed.
  const sprint=burst(a,c.time)
  const travel=speed+sprint*(a.kind==='chromis'?1.139:.687)
  const desired = madd(scale(direction,travel),c.drift,type.manner==='drift'?.99:.23)
  const agility = sprint*10.61+1.12+2.4/(.53+a.size)
  // A slow swimmer already limits thrust and yaw independently in cruise.
  // Averaging opposed headings here would cancel its forward speed.
  a.next = a.kind==='sleeper' ? desired : lerp(a.velocity,desired,ease(agility,dt))
}

const bankingKinds=new Set<SpeciesKey>([
  'jack','anthias','tang','ray','silver','butterfly','turtle','wrasse','chromis',
])

// Apply angular inertia on each physics step. A steering sample can span
// several steps and may point directly behind a slowing swimmer.
function banked(a: Animal,target: Vec,dt: number,time:number) {
  if(a.kind==='veil') return slowTurn(a,target,dt)
  if(a.kind==='sleeper') return cruise(a,target,dt)
  if(!bankingKinds.has(a.kind)) return target
  const ray=a.kind==='ray',turtle=a.kind==='turtle',jack=a.kind==='jack'
  const speed=length(target)
  const yaw=heading(a.velocity),pitch=inclination(a.velocity)
  const delta=(speed>.002?heading(target):yaw)-yaw
  const arc=Math.atan2(Math.sin(delta),Math.cos(delta))
  const rapid=burst(a,time)
  const limit=dt*(turtle?.633:ray?.71:jack?2.78:4.15+8.33*rapid)
  const rise=dt*(turtle?.353:ray?.35:jack?1.27:2.28+3.84*rapid)
  const turn=yaw+clamp(arc,-limit,limit)
  const limitY=turtle?.381:ray?.41:.63
  const lift=clamp(inclination(target),-limitY,limitY)
  const axis=look(turn,pitch+clamp(lift-pitch,-rise,rise))
  if(jack) return scale(axis,Math.max(speed,.21))
  if(!ray && !turtle) return scale(axis,Math.max(speed,.047))
  const prior=length(a.velocity)
  if(turtle) return scale(axis,clamp(Math.max(speed,.146),prior-dt*.232,prior+dt*.439))
  return scale(axis,clamp(Math.max(speed,.461),prior-dt*.31,prior+dt*.58))
}

// A current can reverse across a nearly stationary bell. Integrate the
// attitude separately from translation to preserve the inertia of the arms.
function followFlow(a:Animal,velocity:Vec,dt:number) {
  const attitude=a.attitude??={yaw:heading(a.velocity),effort:1}
  const delta=heading(velocity)-attitude.yaw
  const drag=smooth(.016,.134,Math.hypot(velocity.x,velocity.z))
  const arc=Math.atan2(Math.sin(delta),Math.cos(delta))
  attitude.yaw+=clamp(arc*1.49,-.683,.683)*drag*dt
  attitude.effort+=(Math.min(1.5,length(velocity)/.15)-attitude.effort)*ease(2.39,dt)
}

function displace(a:Animal,c:Conditions,start:Vec,delta:Vec,r:number){
  const center=envelope(start,a.kind,a.size)
  const p=sweep(c.space,center,delta,r)
  return center===start?p:offset(p,0,start.y-center.y,0)
}

export function advance(a: Animal,c: Conditions,dt: number) {
  const aimed=banked(a,a.next,dt,c.time)
  let velocity=aimed
  const before = a.p
  const r=turningRadius(a.kind,a.size)
  let p = displace(a,c,before,scale(velocity,dt),r)
  const away = sub(p,c.eye)
  const space = length(away)
  const limit = .39+(a.kind==='sleeper'?.094*a.size:a.radius)
  if (space<limit) {
    const normal = space<.001 ? look(a.phase) : unit(away)
    p = displace(a,c,p,scale(normal,limit-space),r)
    // Repeated contact should not keep adding the same impulse.
    const reef=a.kind==='chromis'||a.kind==='wrasse'
    const boost=reef ? Math.max(0,.21-dot(normal,velocity)) : Math.max(.42,-dot(normal,velocity)*1.45)
    velocity=madd(velocity,normal,boost)
  }
  if (dist2(p,before)<1e-10 && length(velocity)>.032) {
    velocity = vec(-velocity.z,.12,velocity.x)
  }
  if(velocity!==aimed) velocity=banked(a,velocity,dt,c.time)
  // Integrate an actual stroke. Multiplying speed by absolute time causes
  // visible phase jumps as soon as a swimmer changes pace.
  const v=a.velocity
  const turn=Math.atan2(v.x*velocity.z-v.z*velocity.x,v.x*velocity.x+v.z*velocity.z)
  const banking=clamp(turn*.177/Math.max(dt,.001),-.49,.49)
  a.bank+=(banking-a.bank)*ease(4.7,dt)
  const speed=length(velocity)
  const rate=a.kind==='veil' ? 2*Math.PI*(.049+.447*speed/a.size)
    : a.kind==='sleeper' ? tailRate(speed)
    : a.kind==='turtle' ? flipperRate(speed,a.size)
    : a.kind==='wrasse'||a.kind==='chromis' ? finRate(speed,a.size,a.kind==='chromis')
    : a.kind==='jack' ? 2*Math.PI*Math.min(4.17,.338+.796*speed/a.size)
    : a.kind==='silver' ? 2*Math.PI*(.468+.776*speed/a.size)
    : a.kind==='anthias' ? 2*Math.PI*Math.min(6.97,.964+.797*speed/a.size)
    : a.kind==='jelly' ? pace(a.size,a.phase,a.danger)
    : a.kind==='ray' ? 2*Math.PI*(.189+.223*speed/(.914*a.size))
    : (2.35+2.6/(.18+a.size))*(.47+.59*speed/species[a.kind].speed)
  a.beat+=dt*rate
  if(a.kind==='jelly') followFlow(a,velocity,dt)
  a.velocity = velocity
  a.p = p
}
