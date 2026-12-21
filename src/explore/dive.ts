import { add, distance, dist2, look, madd, PI, scale, vec, type Vec } from '../core/math.ts'
import { animals } from '../geometry/animals.ts'
import { swimmers } from '../geometry/fish.ts'
import { lagoon } from '../geometry/lagoon.ts'
import { lyretail } from '../geometry/basslet.ts'
import { reefs } from '../geometry/reef.ts'
import { garden } from '../geometry/garden.ts'
import { skim } from '../life/contact.ts'
import { Pelagic } from '../life/pelagic.ts'
import { Batches } from '../render/batches.ts'
import type { Quality } from '../render/quality.ts'
import type { Renderer } from '../render/renderer.ts'
import type { Options, Session } from '../state/session.ts'
import { waterColumn } from '../world/kelp.ts'
import { WaterMass } from '../world/water-mass.ts'
import { Grove } from '../world/grove.ts'
import { ground } from '../world/ground.ts'
import { climate, current, habitat, oceanBed, seaLevel, seedKey } from '../world/ocean.ts'
import { free, Obstacles, type WaterSpace } from '../world/solids.ts'
import { TerrainStream } from '../render/stream.ts'
import type { Composition, Layer } from './layer.ts'
import { confine, manual, Motion, withinWorld } from './motion.ts'
import { Pilot } from './pilot.ts'
import { gardenSubjects } from './garden-subjects.ts'
import { firstSurface, Survey, viewSubject, type Subject } from './survey.ts'

export class Dive {
  r: Renderer
  world: Session
  sea: WaterSpace
  seed: number
  grove: Grove
  stream: TerrainStream
  groups: Batches
  life: Pelagic
  survey: Survey
  motion = new Motion()
  pilot = new Pilot()
  layer?: Layer
  lifeDt = 0
  private readonly mass: WaterMass
  private gentle = false
  private population = 1

  constructor(r: Renderer, world: Session, composition: Composition) {
    this.world = world
    this.r = r
    const seed = this.seed = seedKey(world.seed)
    const bed = oceanBed(seed,composition.shape?.(seed,oceanBed(seed)))
    this.sea = {floor:ground(bed),obstacles:new Obstacles(),surface:seaLevel(world.time)-.29}
    this.mass=new WaterMass(seed,bed)
    this.layer = composition.layer?.({session:world,seed,sea:this.sea,renderer:r})
    this.groups = new Batches(r,{...reefs,...garden,...swimmers,...animals,
      lyretail,surge:tier=>lagoon(tier,'wrasse',true)})
    const occupied=(p:Vec)=>this.layer?.occupied(p)??false
    this.stream = new TerrainStream(r,seed,bed,occupied)
    this.grove = new Grove(seed,this.sea.floor,this.sea.obstacles,occupied,
      this.layer?.canopyLimit?.bind(this.layer),this.layer?.anchorage?.bind(this.layer))
    this.life = new Pelagic(seed,this.sea,world.stock,p=>this.grove.refuge(p))
    this.survey = new Survey(world.samples)
    this.arrive(world.pose.p)
  }

  prepare() {
    if(this.grove.nearForest(this.position)) return this.r.assets.outlines.prepare()
  }

  get position() { return this.world.pose.p }
  get depth() { return seaLevel(this.world.time)-this.position.y }
  get water() {
    const p=this.position
    const ambient=habitat(this.seed,p.x,p.z,p.y)
    return this.layer?.water?.(p,ambient)??ambient
  }
  get climate() { const {x,y,z} = this.position; return climate(this.water,y,this.sea.floor(x,z)) }

  // Restore only into open water. A changed local cache or a damaged archive
  // must never strand the observer. The same check protects incoming loads.
  private arrive(position: Vec) {
    this.world.pose.p = {...position}
    this.layer?.update()
    this.grove.update(position)
    if (!free(this.sea,position,.29)) this.world.pose.p = this.findOpen(position)
    this.life.leaveRoom(this.position,this.world.time)
    this.life.refresh(this.position,this.world.time)
    this.pilot.start(null,this.world)
    this.motion.stop()
  }

  private findOpen(pos: Vec) {
    const y = Math.min(this.sea.surface-.31,Math.max(pos.y,this.sea.floor(pos.x,pos.z)+.6))
    for (let i=0;i<360;i++) {
      const p = madd(vec(pos.x,y,pos.z),look(i*2.4,Math.sin(i*5.3)*PI/2),i*.093)
      if(withinWorld(p) && free(this.sea,p,.31)) return p
    }
    throw new Error('position')
  }

  step(dt: number, keys: Set<string>, options: Options,swim?:Vec) {
    const {world,sea,pilot,life,survey} = this
    world.time += dt
    const t = world.time, p = this.position
    if(this.gentle && !options.gentle) life.leaveRoom(p,t)
    this.gentle=options.gentle
    sea.surface = seaLevel(t)-.29
    this.layer?.update()
    this.grove.update(p)
    const flow = this.layer?.flow(p) ?? vec()
    const drift = current(this.seed,p.x,p.z,p.y,t)
    const command = pilot.mode ? pilot.tick({session:world,sea,survey,animals:life.animals,
      grove:this.grove,drift,gentle:options.gentle,population:options.tuning.population??this.population},dt)
      : manual(keys,world.pose,dt,swim)
    const idle = command.speed===0 || dist2(command.direction,vec())<.001
    const natural = pilot.mode==='drift' ? drift : scale(drift,idle?.016:.081)
    this.motion.move(sea,world.pose,command,add(natural,flow),dt)
    this.lifeDt += dt
    if(this.lifeDt>=1/32) {
      life.step(this.position,t,Math.min(.1,this.lifeDt),options.gentle)
      this.lifeDt = 0
    }
    if(!options.gentle) {
      const pass=skim(sea,life.animals,t,p,this.position,this.motion.velocity)
      if(pass) {
        world.pose.p=confine(sea,p,pass.position)
        this.motion.velocity=pass.velocity
        this.motion.track(p,this.position,dt)
      }
    }
    survey.update(world.pose,t,sea,this.r.sx,this.r.sy)
  }

  draw(quality: Quality, options: Options) {
    const {r,world,groups} = this
    const {yaw,pitch,lamp,p} = world.pose
    const water=this.water
    r.begin({seed:this.seed,travel:this.motion.travel,eye:p,yaw,pitch,lamp,fov:options.fov,time:world.time,water,quality,
      canopy:waterColumn(this.seed,p,this.sea.floor),mass:this.mass.follow(p),lights:this.layer?.lights?.()})
    const clearance=p.y-this.sea.floor(p.x,p.z)
    if(water.cold>.325 || quality.detail)
      r.assets.shelf(water.cold,-p.y,clearance,quality.detail)
    const shallows=quality.detail && water.cold<.49 && p.y> -44 && clearance<9
    const stones=p.y< -47 && clearance<25
    const warm=p.y>-44 && clearance<21 && water.cold<.89
    this.stream.draw(shallows?groups:undefined,stones||warm?groups:undefined,quality.detail,warm)
    this.grove.draw(groups,quality,world.time)
    this.population=quality.population
    this.life.draw(groups,this.population,options.gentle,world.time)
    this.layer?.draw(groups)
    groups.flush()
    r.end()
  }

  focus(): Subject {
    const items: Subject[] = this.layer?.observe() ?? []
    for(const a of this.life.sightings)
      if(distance(a.p,this.position)<45) items.push({p:a.p,subject:a.kind,size:a.size})
    for(const a of this.grove.visibleBushes)
      items.push({p:a.center,subject:'cauliflower',size:.438*a.size,support:a.support})
    for(const a of this.grove.visibleVases)
      items.push({p:a.center,subject:'sponge',size:.452*a.size})
    items.push(...gardenSubjects(this.position,this.grove.nearest,this.r.fronds()))
    const found = viewSubject(this.world.pose,items,this.sea)
    if(found) return {p:{...found.p},subject:found.subject,size:found.size}
    const {p,yaw,pitch} = this.world.pose
    const hit = firstSurface(p,look(yaw,pitch),this.sea,27)
    return {p:hit?.p??{...p},subject:this.climate,size:0}
  }

  interact() {
    if(!this.layer?.available()) return
    const result = this.layer.interact()
    if(result.position && free(this.sea,result.position,.29)) this.arrive(result.position)
    return result
  }

  dispose() {
    this.stream.dispose()
    this.groups.dispose()
    this.grove.dispose()
    this.layer?.dispose()
    this.r.assets?.reset()
  }
}
