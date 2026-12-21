import { add, clamp, ease, length, lerp, look, PI, scale, sub, TAU, vec, wrap, type Vec } from '../core/math.ts'
import { MAX_COORD } from '../world/ocean.ts'
import { stroke, sweep, type WaterSpace } from '../world/solids.ts'
import type { Pose } from '../state/session.ts'

export const MIN = .35, MAX = 18
export interface Command {
  direction: Vec
  speed: number
}

export function rotate(pose: Pose, dx: number, dy: number) {
  pose.yaw = wrap(pose.yaw+dx,TAU)
  pose.pitch = clamp(pose.pitch+dy,-PI*.497,PI*.497)
}
export function shift(pose: Pose, delta: number) {
  pose.speed = clamp(pose.speed*Math.exp(delta),MIN,MAX)
}

export function manual(keys: Set<string>,pose: Pose,dt: number,swim?:Vec): Command {
  const axis = (a: string,b: string) => Number(keys.has(a))-Number(keys.has(b))
  const x = axis('KeyD','KeyA')+(swim?.x??0)
  const y = axis('Space','KeyC')+axis('KeyE','KeyQ')+(swim?.y??0)
  const z = axis('KeyW','KeyS')+(swim?.z??0)
  rotate(pose,dt*1.3*axis('ArrowRight','ArrowLeft'),dt*1.1*axis('ArrowUp','ArrowDown'))
  const direction = add(scale(look(pose.yaw,pose.pitch),z),scale(look(pose.yaw+PI/2),x))
  direction.y += y
  const faster = keys.has('ShiftLeft') || keys.has('ShiftRight')
  return { direction:scale(direction,1/Math.max(1,length(direction))), speed:Math.min(MAX,pose.speed*(faster?2.4:1)) }
}

export function withinWorld(p:Vec) {
  return Math.abs(p.x)<=MAX_COORD && Math.abs(p.z)<=MAX_COORD
}

// Preserve a distant sighting for the chart, but steer only as far as
// the navigable water. Re-run contact for a truncated step so that
// projecting a deflection onto the limit cannot put the eye in a wall.
export function destination(p:Vec) {
  const bound=(x:number)=>clamp(x,-MAX_COORD,MAX_COORD)
  return vec(bound(p.x),p.y,bound(p.z))
}

export function confine(space:WaterSpace,start:Vec,next:Vec) {
  if(withinWorld(next)) return next
  const q=sweep(space,start,sub(destination(next),start))
  return withinWorld(q)?q:start
}

export class Motion {
  velocity = vec()
  travel = vec()
  speed = 0

  move(space: WaterSpace, pose: Pose, command: Command, drift: Vec, dt: number) {
    const steer = scale(command.direction,Math.min(MAX,command.speed))
    const flow = scale(drift,Math.min(.82/(length(drift)||1),1))
    const desired = add(steer,flow)
    this.velocity = lerp(this.velocity,desired,ease(length(steer)>.1 ? 4.5 : 5.7,dt))
    if(length(this.velocity)>MAX) this.velocity = scale(this.velocity, MAX/length(this.velocity))
    const start = pose.p
    const next = confine(space,start,stroke(space,start,scale(this.velocity,dt)))
    this.track(start,next,dt)
    pose.p = next
  }

  // Motion against a wall may have a large command and no displacement.
  track(start:Vec,next:Vec,dt:number) {
    const step=sub(next,start),seconds=Math.max(.00001,dt)
    this.travel=scale(step,1/seconds)
    this.speed=length(step)/seconds
  }

  stop() { this.velocity = vec(); this.travel = vec(); this.speed = 0 }
}
