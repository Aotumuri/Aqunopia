import { clamp, dist2, heading, inclination, length, look, PI, scale, smooth, sub, vec, type Vec } from '../core/math.ts'
import { hashSeed, random } from '../core/random.ts'
import { current, DAY, sky } from '../world/ocean.ts'
import { unobstructed, type WaterSpace } from '../world/solids.ts'
import { advance, steer, type Animal, type Conditions } from './behavior.ts'
import { initialPoint, MAX_LIFE, radius, ranges, type Nest, type Stock } from './habitats.ts'
import { overlaps } from './contact.ts'
import { breathe, feeding } from './sleeper.ts'
import { intake } from './sail.ts'
import { thrust } from './pectoral.ts'
import { rigs } from './models.ts'
import { appearance, lengthAtSpawn, species } from './species.ts'
import type { Batches } from '../render/batches.ts'

function spawn(space: WaterSpace, seed: number, key: string, n: Nest, time: number, reserved?:Animal[]): Animal | undefined {
  const id = hashSeed(seed+'|'+key), rng = random(id)
  const kind = n.kind, type = species[kind]
  const size = lengthAtSpawn(kind,key,rng())
  const p = initialPoint(n,id,space,size,reserved)
  if (!p) return
  const velocity = scale(look(n.heading+.5*(rng()-.5),.16*(rng()-.5)),type.speed*.85)
  const phase=rng()*2*PI
  return { key, kind, p, size, velocity, nest:n, phase, bank:0, beat:phase,
    tone:.87+.28*rng(), radius:radius(kind,size), danger:0, born:time, next:velocity, lastMeal:time-28 }
}

const span = 9
function bin(x: number, y: number, z: number) {
  return Math.floor(x/span)+':'+Math.floor(y/span)+':'+Math.floor(z/span)
}

// A neighborhood is gathered once per occupied cell, not once per fish.
function buckets(animals: Animal[]) {
  const cells = new Map<string,Animal[]>()
  for (const a of animals) {
    const {x,y,z} = a.p, k = bin(x,y,z)
    if (!cells.has(k)) cells.set(k,[])
    cells.get(k)!.push(a)
  }
  const near = new Map<string,Animal[]>()
  return (p: Vec) => {
    const k = bin(p.x,p.y,p.z)
    const known = near.get(k)
    if(known) return known
    const out: Animal[] = []
    for (let i=-1;i<=1;i++) for(let j=-1;j<=1;j++) for(let l=-1;l<=1;l++) {
      const a = cells.get(bin(p.x+i*span,p.y+j*span,p.z+l*span))
      if (a) out.push(...a)
    }
    near.set(k,out)
    return out
  }
}

export class Pelagic {
  seed: number
  space: WaterSpace
  losses: Stock
  animals: Animal[] = []
  sightings: Animal[] = []
  private previousEye?:Vec
  marker = vec(Infinity,0,0)
  last = -Infinity
  tick = 0
  // Discrete life is simulated only close to the observer. At range a stock
  // becomes an analytical cohort with reversible seasonal and activity changes.
  shelter?: (home:Vec)=>Vec|undefined
  constructor(seed: number, space: WaterSpace, losses: Stock, shelter?: (home:Vec)=>Vec|undefined) {
    this.shelter=shelter
    this.seed = seed
    this.space = space
    this.losses = losses
  }

  // A transfer or restoring normal encounters can put the eye inside a
  // previously invisible swimmer. Defer that local representative instead
  // of forcing a large camera displacement. The stock remains intact.
  leaveRoom(eye:Vec,time:number) {
    this.previousEye=undefined
    this.sightings.length=0
    this.animals=this.animals.filter(a=>!overlaps(a,eye,time))
  }

  refresh(eye: Vec, time: number) {
    for (const [key,next] of Object.entries(this.losses)) if (time>=next) delete this.losses[key]
    const old = new Map(this.animals.map(a=>[a.key,a]))
    const groups = ranges(this.seed,this.space,eye)
    const active: Animal[] = []
    for (const n of groups) {
      // The stock key remains tied to the source cell. A live school
      // can feed at the crown of a nearby colony across a cell border.
      if(n.kind==='chromis') {
        const perch=this.shelter?.(n.p)
        if(perch) n.p=perch
        n.spread=.883
      }
      const season = .88+.12*Math.cos(n.phase+time/DAY*PI)
      const count = Math.max(1,Math.round(n.count*season))
      // Reserve sites in stock order even for absent fish. Losing an
      // early neighbour must not move the rest of the school on reload.
      const reserved:Animal[]|undefined=n.kind==='jack'||n.kind==='wrasse'||n.kind==='chromis'?[]:undefined
      for(let i=0;i<count && active.length<MAX_LIFE;i++) {
        const key = n.key+'#'+i
        const prior=old.get(key),absent=this.losses[key]>time
        const recruit=reserved || (!prior && !absent) ? spawn(this.space,this.seed,key,n,time,reserved) : undefined
        if(recruit) reserved?.push(recruit)
        if(absent) continue
        const a=prior??recruit
        if(a && !prior && overlaps(a,eye,time)) continue
        if (a) {
          if(this.last===-Infinity) a.born=time-1.2
          active.push(a)
        }
      }
      if (active.length>=MAX_LIFE) break
    }
    // A moving adult can still be visible after its home leaves the
    // neighborhood. Prefer it over one distant member of a dense shoal,
    // even on refreshes where the population has reached the cap.
    for(const a of this.animals) {
      if((a.size<8 && a.kind!=='sleeper') || this.losses[a.key] ||
          dist2(a.p,eye)>(a.kind==='sleeper'?149:240)**2 || active.includes(a)) continue
      if(active.length<MAX_LIFE) active.push(a)
      else {
        let far=-1,range=0
        for(let i=0;i<active.length;i++){
          const b=active[i]
          if(b.size>=8 || b.kind==='sleeper') continue
          const d=dist2(b.p,eye)
          if(far<0 || d>range){far=i;range=d}
        }
        if(far>=0) active[far]=a
      }
    }
    this.animals = active
    this.marker = {...eye}
    this.last = time
  }

  step(eye: Vec, time: number, dt: number, gentle: boolean) {
    if (dist2(this.marker,eye)>13**2 || time-this.last>11) this.refresh(eye,time)
    // Discontinuous arrivals have no optical approach.
    const observer=this.previousEye && dt>0 && dist2(eye,this.previousEye)<(dt*22)**2
      ? scale(sub(eye,this.previousEye),1/dt) : undefined
    this.previousEye={...eye}
    const c: Conditions = {eye,observer,space:this.space,time,gentle,sun:sky(time).sun,
      drift:current(this.seed,eye.x,eye.z,eye.y,time)}
    const near = buckets(this.animals)
    const step = ++this.tick
    for (let i=0;i<this.animals.length;i++) {
      const a = this.animals[i]
      const d = dist2(a.p,eye)
      const period = d>43**2 ? 12 : d>18**2 ? 5 : 2
      if ((i+step)%period===0 || d<9) steer(a,near(a.p),c,Math.min(.4,dt*(d<9?1:period)))
    }
    for (const a of this.animals) {
      advance(a,c,dt)
      const b = a.prey
      if (b && !this.losses[b.key] &&
          (a.kind==='sleeper'?feeding(a,b):dist2(a.p,b.p)<(.36*a.size+b.radius)**2) &&
          unobstructed(this.space,a.p,b.p,.04)) {
        this.losses[b.key] = time+DAY*(.41+.075*b.phase)
        a.lastMeal = time
        a.prey = undefined
      }
    }
    if (this.animals.some(a=>this.losses[a.key]))
      this.animals = this.animals.filter(a=>!this.losses[a.key])
  }

  // Keep observation separate from the simulated stock. A pending skin
  // suppresses the coarse silhouette without putting a fish in the image.
  private submitted(a:Animal,result:boolean|'pending') {
    if(result===true) this.sightings.push(a)
    return !!result
  }

  draw(batches: Batches,population: number,gentle: boolean,time: number) {
    this.sightings.length=0
    for (const a of this.animals) {
      const d = Math.sqrt(dist2(a.p,batches.r.eye))
      const shy = gentle && (species[a.kind].manner==='hunt' || a.size>8)
      const reach = Math.min(batches.r.reach,37+54*a.size)
      const giant=a.kind==='veil',shark=a.kind==='sleeper',solid=giant||shark
      if (d>reach || (!solid && population<1 && d>16 && a.phase>population*2*PI)) continue
      const far = 1-smooth(reach*.64,reach,d)
      const enter = a.born<1 ? 1 : smooth(0,1.13,time-a.born)
      const safe = shy ? smooth(.6+a.radius,5+a.radius,d) : smooth(.18,.39,d)
      const factor = Math.min(far,enter,safe)
      // A disc can span most of the view well before its center reaches
      // the observer. Fade through the water at its physical dimensions.
      const presence=solid?Math.min(enter,1-smooth(.82*reach,reach,d),
        shy?smooth(1.18*a.size,1.93*a.size,d):1):factor
      if(presence<.002 || (!solid && factor<.02)) continue
      const yaw = PI/2-(a.attitude?.yaw??heading(a.velocity))
      const pitch = clamp(inclination(a.velocity),-.64,.64)
      const speed = length(a.velocity)
      if(a.kind==='jelly') {
        const r=batches.r
        const width=r.canvas.height*a.size*factor*.38/(r.sy*Math.max(.01,d))
        if(width<1.8 || !r.visible(a.p,a.size*1.23)) continue
        const tier=width>206?0:width>69?1:2
        const stroke={beat:a.beat,breath:a.phase+time*(.71+.246*a.tone),
          bank:a.bank*.113+.069*Math.cos(a.phase+.623*time),effort:a.attitude?.effort??1,
          detail:smooth(25,33,width)}
        const lean=-.146*stroke.effort+.048*Math.sin(a.beat+.37)
        if(this.submitted(a,r.swim(120+tier,a.p,yaw,lean,a.size*factor,stroke))) continue
      }
      if(shark) {
        const r=batches.r
        if(!r.visible(a.p,a.size*.59)) continue
        const pixels=r.canvas.height*a.size/(2*r.sy*Math.max(.01,d))
        const tier=pixels>491?0:pixels>183?1:2
        if(this.submitted(a,r.swim(200+tier,a.p,yaw,pitch,a.size,{presence,...breathe(a,time)}))) continue
      }
      if(giant){
        const r=batches.r
        if(!r.visible(a.p,a.size*1.078)) continue
        const width=r.canvas.height*a.size/(r.sy*Math.max(.01,d))
        const tier=width>723 ? 0 : width>317 ? 1 : 2
        const stroke={presence,...intake(a,time)}
        if(this.submitted(a,r.swim(150+tier,a.p,yaw,pitch,a.size,stroke))) continue
      }
      const model=appearance(a.kind,a.key)
      const rig=rigs[model]
      const effort=rig?Math.min(1.6,speed/species[a.kind].speed):0
      if(rig) {
        const r=batches.r
        const pixels=r.canvas.height*a.size*factor/(2*r.sy*Math.max(.01,d))
        if(pixels>=rig.range && r.visible(a.p,a.size*rig.radius)) {
          const width=pixels*rig.span
          const tier=width>256 ? 0 : width>115 ? 1 : 2
          const motion={beat:a.beat,bank:a.bank,effort,mark:a.phase,
            breath:a.phase+time*rig.breathe}
          if(this.submitted(a,r.swim(rig.base+tier,a.p,yaw,pitch,a.size*factor,motion))) continue
        }
      }
      const banked=rig?.banked
      const shown=batches.add({model,p:a.p,size:a.size,yaw,pitch:a.kind==='jelly'?0:pitch,
        phase:banked||shark?a.beat:a.phase,bank:banked?a.bank:undefined,
        thrust:a.kind==='wrasse'||a.kind==='chromis'?thrust(effort,a.kind==='chromis'):undefined,
        tone:a.tone*(.96+.04*Math.min(1,speed))},solid?1:factor,a.size)
      if(shown) this.sightings.push(a)
    }
  }
}
