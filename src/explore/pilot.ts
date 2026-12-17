import { add, clamp, distance, ease, heading, inclination, length, lerp, look, madd, PI, scale, sub, turn, unit, vec, type Vec } from '../core/math.ts'
import type { Animal } from '../life/behavior.ts'
import { intimidating, represented } from '../life/encounters.ts'
import type { Session } from '../state/session.ts'
import { free, unobstructed, type WaterSpace } from '../world/solids.ts'
import type { Command } from './motion.ts'
import { Crossing } from './passages.ts'
import { frontierGoal } from './frontier.ts'
import { scenicGoal, type Column } from './scenery.ts'
import { destination, rotate } from './motion.ts'
import { bearing, detour, terrainBearing } from './route.ts'
import type { Survey } from './survey.ts'

export type Mode = 'scenic'|'drift'|'life'|'frontier'|'depth'|'course'|'revisit'
export interface PilotInput {
  session: Session
  sea: WaterSpace
  survey: Survey
  drift: Vec
  animals: Animal[]
  gentle?: boolean
  population?: number
  grove?: { columns: (eye:Vec,reach?:number)=>Column[] }
}

function observable(input:PilotInput,a:Animal,distance:number) {
  return !(input.gentle && intimidating(a)) && represented(a,distance,input.population??1)
}

export class Pilot {
  mode: Mode | null = null
  aim = vec()
  direction = vec()
  path: Vec[] = []
  nextLook = 0
  nextPlan = 0
  nextRoute = 0
  goal?: Vec
  focus?: Animal
  arrived = false
  sample = vec()
  sampleTime = 0
  avoidUntil = 0
  private cruise = 0
  private track:Vec[]=[]
  private crossing=new Crossing()

  start(mode: Mode | null,s: Session) {
    this.mode = mode
    this.track=[]
    this.crossing=new Crossing()
    this.path = []
    this.focus = this.goal = undefined
    this.nextLook = this.nextPlan = this.nextRoute = 0
    this.avoidUntil = 0
    this.sample = s.pose.p
    this.sampleTime = s.time
    this.direction = look(s.pose.yaw,s.pose.pitch)
    this.aim = this.direction
    this.arrived = false
  }

  private choose(input: PilotInput) {
    const {sea,session:s,animals,survey} = input
    const {p,yaw} = s.pose
    this.nextLook = s.time+6.3
    if (this.mode==='course'||this.mode==='revisit') {
      this.goal = s.target ? destination(s.target) : undefined
      return
    }
    if (this.mode==='scenic' || this.mode==='frontier') {
      this.track.push(p)
      if(this.track.length>74) this.track.shift()
      const direction=heading(this.direction),scenic=this.mode==='scenic'
      const pace=Math.min(scenic?1.17:2.6,s.pose.speed)
      const next=this.crossing.seek(sea,survey,this.track,direction,s.time,pace,scenic)
      const columns=input.grove?.columns(p)??[]
      this.goal=next??(scenic?scenicGoal(sea,survey,p,direction,s.time,columns,this.track):
        frontierGoal(sea,survey,p,direction,s.time,s.pose.lamp,columns,this.track))
      return
    }
    if (this.mode==='life') {
      let best = -Infinity
      this.focus = undefined
      for (const a of animals) {
        const d = distance(a.p,p)
        if(d<2 || d>31 || !observable(input,a,d)) continue
        const score = Math.min(3,a.size)*2 - Math.abs(d-7)*.22 - Math.abs(turn(yaw,heading(sub(a.p,p))))
        if(score>best && unobstructed(sea,p,a.p,.08)) { this.focus = a; best = score }
      }
    }
    let best = -Infinity
    for(let i=0;i<15;i++) {
      const a = yaw+((i%2===0)?1:-1)*i*.199+Math.sin(s.time*.18)*.37
      const end = madd(p,look(a),13+i%4*3)
      const h = sea.floor(end.x,end.z)
      let rating = Math.cos(a-yaw)*1.52
      end.y = clamp(h+4.3+Math.cos(s.time*.23)*1.36,p.y-5,Math.min(sea.surface-1.8,p.y+5))
      if (this.mode==='depth') {
        end.y = Math.max(h+3,p.y-16)
        rating += clamp((p.y-h)/20,-3,2) - h*.015
      }
      if (!free(sea,end,.6)) continue
      if (unobstructed(sea,p,end,.45)) rating+=2
      if (rating>best) { this.goal=end; best=rating }
    }
  }

  private plan(input: PilotInput) {
    const {sea,session:s,drift} = input
    const {p,yaw} = s.pose
    const short=this.mode==='frontier' && this.goal && distance(p,this.goal)<3.24
    if (!this.goal || short || s.time>this.nextLook) this.choose(input)
    if (this.focus && !input.animals.includes(this.focus)) this.focus=undefined
    let target = this.focus?.p ?? this.goal ?? madd(p,look(yaw,.2),8)
    if(this.mode==='drift') target = madd(p,unit(add(drift,scale(look(yaw),.11))),10)
    const gap = distance(p,target)
    const direct = this.mode==='course' || this.mode==='revisit'
    if (direct && gap<1.45) { this.mode=null; this.arrived=true; return }
    const final = direct && gap<12 && unobstructed(sea,p,target,.32)
    const desired = direct && !final ? terrainBearing(sea,p,target,s.pose.speed) : unit(sub(target,p))
    const near = madd(p,desired,Math.min(gap,16))
    if (final) this.path=[]
    else if (direct && s.time>=this.nextRoute) {
      this.nextRoute = s.time+1.8
      this.path = unobstructed(sea,p,near,.39) ? [] : detour(sea,p,near)
    }
    while (this.path.length && distance(this.path[0],p)<1.16) this.path.shift()
    let guide = this.path.length ? unit(sub(this.path[0],p)) : desired
    if (this.focus && gap<4+this.focus.size) guide = look(heading(desired)+1.34)
    if (s.time-this.sampleTime>3) {
      if (distance(p,this.sample)<.67 && this.mode!=='drift') this.avoidUntil = s.time+2.7
      this.sample=p
      this.sampleTime=s.time
    }
    if (s.time<this.avoidUntil) guide = look(yaw+PI*.68,.77)
    const pace = direct?Math.min(s.pose.speed,gap*.58,this.path.length?2.3:9):
      this.mode==='drift'?.24:this.mode==='life'?.81:this.mode==='scenic'?1.17:2.6
    this.cruise = Math.min(s.pose.speed,pace)
    const reach=clamp(this.cruise*2.4,3.2,14)
    const columns=this.mode==='scenic'||this.mode==='frontier'?input.grove?.columns(p,reach+3.7):undefined
    this.aim = final ? desired : bearing(sea,p,guide,this.direction,reach,columns)
    this.nextPlan=s.time+.24
  }

  tick(input: PilotInput, dt:number): Command {
    const s = input.session
    // A settings change can land between planning frames. Release the
    // old sightline before turning the camera toward an obscured swimmer.
    if(this.focus && !observable(input,this.focus,distance(this.focus.p,s.pose.p))) {
      this.focus=this.goal=undefined
      this.nextPlan=0
    }
    if(s.time>=this.nextPlan) this.plan(input)
    if(!this.mode) return {direction:vec(),speed:0}
    this.direction=lerp(this.direction,this.aim,ease(3.5,dt))
    const gaze = this.focus ? unit(sub(this.focus.p,s.pose.p)) : this.direction
    const pan = heading(gaze) + (this.mode==='scenic'?.18*Math.sin(s.time*.31):0)
    const tilt = this.focus ? inclination(gaze) : inclination(gaze)*.79-.08
    const speed = this.mode==='course' ? .93 : .52
    const delta = (angle:number) => clamp(angle*ease(1.73,dt),-speed*dt,speed*dt)
    if (length(gaze)>.02) rotate(s.pose,delta(turn(s.pose.yaw,pan)),delta(tilt-s.pose.pitch))
    return {direction:this.direction,speed:this.cruise}
  }
}
