import { clamp, offset, smooth, TAU, vec, type Vec } from '../core/math.ts'
import { cell, noise, random } from '../core/random.ts'
import type { Instance } from '../render/batches.ts'
import { pressure, riseLimit, tubes } from './springs.ts'
import { gentle } from './ground.ts'
import { habitat, TILE, type Bed, type Habitat } from './ocean.ts'
import { crowdedSites, fringe, ledgePatch } from './understory.ts'
import { anchorSize, forestPlant, frondLength, vigour } from './kelp.ts'
import { bearsGrowth, type Epifauna } from './epifauna.ts'
import type { Bush } from './pocillopora.ts'
import { ledges, settle } from './settlement.ts'
import { boundary, rooted, shelfLean } from './colonies.ts'
import { ellipsoid, type Solid } from './solids.ts'

export interface Plant extends Instance {
  priority: number
  vigour?: number
  heightLimit?: number
  pressure?: number
  fixed: boolean
  // The survey point is stable. Tissue and its bound can sit higher
  // where the supporting crest reaches through the loose bed.
  tissue?: Instance & {fixed:boolean}
  // A companion tuft can root in adjacent soft sediment without
  // changing the sampled position or the holdfast occupying it.
  fringe?: Instance & {fixed:boolean}
  recruits?: boolean
  understory?: ReturnType<typeof ledgePatch>
  foot?: Instance
  debris?: Instance[]
  bushes?: Bush[]
  life?: Epifauna
}

export interface Garden {
  items: Plant[]
  solids: Solid[]
  crowded?:ReadonlySet<Vec>
  hi: number
  lo: number
}

export type PlantFilter = (p: Vec) => boolean
// Evaluate a measured reef attachment after fitting it to the rock.
// Results must depend only on stable world data, never tile residency.
export type Anchorage = (x:number,z:number,top:number,width:number)=>boolean
// Metres of viable growth above the shoot origin. Evaluate from stable
// habitat geometry, independent of the current view and resident tiles.
export type CanopyLimit = (root:Vec,height:number,kind:'kelp'|'canopy')=>number
const bushes = ['antler','fan','sponge','gold','peony','lobe','violet','ember','indigo']
const plants = ['eelgrass','eelgrass','ribbon']

function populate(seed: number, bed: Bed, tx: number, tz: number, excluded?: PlantFilter,limit?:CanopyLimit): Garden {
  const originX = tx*TILE, originZ = tz*TILE
  const items: Plant[] = [], solids: Solid[] = []
  let lo = Infinity, hi = -Infinity
  const rand = random(cell(seed,tx,tz,161))
  function place(model: string, p: Vec, size: number, fixed=false, priority=rand(), yaw=rand()*TAU, water?:Habitat) {
    if (p.y + size*.95 > -.53 || excluded?.(p)) return
    const phase = rand()*TAU, tone = .82+rand()*.35
    // Keep the random draws of surrounding colonies independent of
    // changes to the ice front and the height of its exposed stone.
    if(model==='frost' && water) {
      const h=water
      const margin=smooth(-.69,-1.93,h.temperature)
      if(h.temperature> -1.85) {
        if(priority>.27+.38*margin) return
        model='boulder'
        size*=.279
      } else size*=.292+.266*priority+.113*h.rock
    } else if(water && (model==='kelp' || model==='canopy' || model==='ribbon' || model==='eelgrass')) {
      if(priority<=water.stress) return
      size*=1.-.79*water.stress
    }
    const plant:Plant={model,p,size,yaw,phase,tone,priority,pitch:0,fixed}
    if(model==='boulder' && p.y> -35 && size>=.63) {
      const h=habitat(seed,p.x,p.z,p.y)
      plant.recruits=h.reef>.29 && h.stress<.5
    }
    plant.pitch=shelfLean(plant,bed)
    const giant=forestPlant(plant)
    if(giant && water) plant.vigour=vigour(plant,water)
    if(limit && giant) {
      // Keep every preceding draw, even for a shoot that cannot take
      // hold. Never leave an invisible obstacle where it would root.
      const foot=anchorSize(plant)
      const root=offset(p,0,.31+.243*foot,0)
      const full=frondLength(plant,1.085)
      const available=limit(root,full,plant.model)
      if(available<full) {
        if(available<foot) return
        plant.heightLimit=available
      }
    }
    items.push(plant)
    lo = Math.min(lo,p.y-size)
    if(model==='vent' && water) plant.pressure=pressure(seed,plant,water.heat)
    // Keep the tile in the visible set when only a plume clears the
    // brow of a ridge or the stone lies below the frame.
    const extent=giant?frondLength(plant,1.085)+.61:plant.pressure?size*1.22+riseLimit:size*1.6
    hi=Math.max(hi,p.y+extent)
    const hull=boundary(plant)
    if(giant) {
      const a=anchorSize(plant)
      solids.push(ellipsoid(offset(p,0,.31,0),vec(a*.461,.191*a,.452*a)))
    } else if(model==='vent') solids.push(...tubes(plant))
    else if(hull) solids.push(hull)
    else if (fixed) {
      const r=size*.39
      solids.push(ellipsoid(offset(p,0,r,0),vec(r,.49*size,r)))
    }
    return plant
  }
  function tuft(x: number,z: number, size: number, dense: boolean) {
    const model = bushes[Math.floor(rand()*bushes.length)]
    const yaw = model==='fan' ? (rand()-.5)*1.64 : rand()*TAU
    const p = vec(x,bed(x,z)-size*.08,z)
    place(model,p,size,size>1.1,.01,yaw)
    for (let i=0; i<(dense?6:2); i++) {
      const a = rand()*TAU, d = size*(.38+rand()*.76)
      const sx = x+Math.cos(a)*d, sz = z+Math.sin(a)*d
      const h = size*(.24+rand()*.5)
      const species = rand()<.48 ? bushes[Math.floor(rand()*bushes.length)] : plants[i%3]
      place(species,vec(sx,bed(sx,sz)-h*.12,sz),h)
    }
  }
  // Calcareous outcrops on both sides of a navigable opening.
  for (const [x,z,h] of [[-3.85,-4,1.97],[4,-5,1.61],[-5.7,-8.8,1.36],
    [6.1,-9.1,1.96],[-2.9,-3.25,1.28],[3.1,-3.4,1.49],[7.5,-14.5,2]]) {
    if (Math.floor(x/TILE)!==tx || Math.floor(z/TILE)!==tz) continue
    const p = vec(x,bed(x,z),z)
    place('boulder',p,h,true,0)
    const accent = x<0 ? (z< -5?'gold':z < -3.5?'fan':'violet') : (z< -8?'sponge':z< -4?'ember':'peony')
    place(accent,offset(p,0,.55*h,0),h*1.05,true,0,.37+x*.12)
    tuft(x*.89,z-1.1,h*.81,true)
  }

  const count = 13
  for (let i=0;i<count;i++) for (let j=0;j<count;j++) {
    const x = originX + (i+rand())*TILE/count
    const z = originZ + (j+rand())*TILE/count
    const y = bed(x,z)
    const d = Math.hypot(x,z)
    if (d < 3.4 || y> -2) continue
    const h = habitat(seed,x,z,y)
    const p = vec(x,y,z)
    const cluster = noise(seed+140,x,z,9)*.56 + h.rock*.74
    const home = 1-smooth(26,48,d)
    const path = (1-smooth(1.4,4.75,Math.abs(x-1.2*Math.sin(z*.17))))*home
    const reach = clamp(.26+cluster*.63+.54*home-path*.92,.016,1)
    const roll = rand()
    if (roll > reach) {
      if (roll>.966 && y>-55) place('star',offset(p,0,.025,0),.25+rand()*.27)
      continue
    }
    if (h.canopyPotential>.31 && rand()<h.canopyPotential) {
      const size = Math.min(-y*.86,3.3+rand()**.72*15)
      const frond=place(rand()<.5?'kelp':'canopy',offset(p,0,-.31,0),size,false,rand(),rand()*TAU,h)
      const lower=place('ribbon',p,1.5+rand(),false,rand(),rand()*TAU,h)
      if(frond && lower) {
        const skirt=fringe(lower,bed,h.rock,frond.vigour??1,excluded)
        if(skirt) {
          lower.fringe={...lower,...skirt}
          lo=Math.min(lo,skirt.p.y-skirt.size)
          hi=Math.max(hi,skirt.p.y+skirt.size*1.6)
        } else lower.understory=ledgePatch(lower,bed,solids,excluded,frond.vigour)
      }
    } else if (h.heat>.52 && rand()<.26) {
      place('vent',p,1.1+rand()*5,true,rand(),rand()*TAU,h)
    } else if (h.cold>.66 && rand()<.39 && y>-190) {
      place('frost',p,1.1+rand()*6,true,rand(),rand()*TAU,h)
    } else if (y<-115 && h.food>.6 && rand()<.53) {
      // Settle on gently inclined, exposed hard bottom in cool, rich water.
      // Retain the same random draws for neighbours in established tiles.
      const v=rand()
      const woven=h.rock>.54 && h.heat<.41 && y< -153 && roll<.34 &&
        supported(bed,p,.318+v*.664)
      if(woven) place('basket',offset(p,0,-.021,0),.318+v*.664,true)
      else place('bells',p,.42+v*1.76)
    } else if (h.reef>.29 && rand()<.29+.45*h.reef) {
      tuft(x,z,.65+rand()**1.5*1.38,home>.41)
    } else if (y>-74 && h.food+home>.62 && rand()<.68) {
      place(plants[i%plants.length],offset(p,0,-.045,0),.26+rand()*1.13,false,rand(),rand()*TAU,h)
    } else if (cluster>.37 && rand()<.36) {
      const size = .52+rand()**3*(y < -35 ? 6.8 : 2.27)
      place(rand()<.29?'pillar':'boulder',offset(p,0,-size*.17,0),size,true)
    }
  }
  return {items,solids,lo,hi}
}

function supported(bed:Bed,p:Vec,size:number) {
  // Three bulbs inside a 21 cm base. An abrupt negative step could
  // leave one of the younger tubes standing free.
  for(let i=0;i<8;i++) {
    const a=TAU*i/8
    const gap=p.y-bed(p.x+Math.cos(a)*.21*size,p.z+Math.sin(a)*.21*size)
    if(gap>.021+.025*size || gap<-.08*size) return false
  }
  return true
}

type Neighbours=(x:number,z:number)=>Garden

// A stalk can colonise soft relief, but a steep face buries the lower
// leaves on one side. Measure at the spread of an open crown.
function escarpment({p:{x,y,z},size}:Plant,bed:Bed) {
  const reach=size*.32,step=.302*size
  return Math.abs(bed(x+reach,z)-y)>step || Math.abs(bed(x-reach,z)-y)>step ||
    Math.abs(bed(x,z+reach)-y)>step || Math.abs(bed(x,z-reach)-y)>step
}

function sheltered(p:Plant,lookup:Neighbours) {
  // Match the widest deformed rock, including one grown outside this
  // tile. The largest deep outcrop has a scale of 7.32 m.
  const {x,z}=p.p,reach=7.32*1.43+p.size*.54
  for(let i=Math.floor((x-reach)/TILE);i<=Math.floor((x+reach)/TILE);i++)
    for(let j=Math.floor((z-reach)/TILE);j<=Math.floor((z+reach)/TILE);j++)
      for(const a of lookup(i,j).items) {
        if(a.model!=='boulder' && a.model!=='pillar' && a.model!=='vent' && a.model!=='frost' &&
          !(p.model==='bells' && a.model==='basket')) continue
        const span=(a.model==='boulder' || a.model==='pillar'?1.43:.71)*a.size+.54*p.size
        if((a.p.x-x)**2+(a.p.z-z)**2<span*span) return true
      }
  return false
}

// Evaluate neighbours before admitting a new colony. Cache only the
// immutable proposals, so revisits and opposite travel orders agree.
export function nursery(seed:number,bed:Bed,excluded?:PlantFilter,limit?:CanopyLimit,
                        anchorage?:Anchorage) {
  const drafts=new Map<string,Garden>()
  function lookup(x:number,z:number) {
    const key=x+','+z
    const known=drafts.get(key)
    if(known) return known
    const candidate=populate(seed,bed,x,z,excluded,limit)
    if(drafts.size>=48) drafts.delete(drafts.keys().next().value!)
    drafts.set(key,candidate)
    return candidate
  }
  function tile(x:number,z:number) {
    let garden=lookup(x,z)
    if(garden.items.some(a=>a.recruits || rooted(a) || bearsGrowth(a))) {
      const plots:Garden[]=[]
      for(let a=x-1;a<=x+1;a++) for(let b=z-1;b<=z+1;b++) plots.push(lookup(a,b))
      // A tuft can cross a tile boundary. Its owner determined whether the
      // original survey adjusted it, even if the shoot now lies inside.
      const opening=(x===-1 || x===0) && (z===-1 || z===0)
      garden=settle(garden,bed,ledges(plots),excluded,opening,anchorage)
    }
    if(garden.items.some(a=>a.understory)) garden={...garden,crowded:crowdedSites(garden,lookup)}
    const hidden=new Set<Vec>()
    for(const p of garden.items) {
      const shoot=p.fringe??p
      // Each sheath sinks .941 shoot lengths, at most .28 off axis.
      // Suppress exposed grass on cliffs even at partial growth. Keep
      // original candidates and neighbours independent of this check.
      if(!p.understory && (p.model==='ribbon' || p.model==='eelgrass') &&
        !gentle(bed,shoot.p.x,shoot.p.z,shoot.size*1.085*.28,3)) hidden.add(p.p)
      if(p.model==='bells' && (escarpment(p,bed) || sheltered(p,lookup))) hidden.add(p.p)
      if(p.model==='basket' && sheltered(p,lookup)) hidden.add(p.p)
    }
    if(!hidden.size) return garden
    return {...garden,items:garden.items.filter(o=>!hidden.has(o.p)),
      solids:garden.solids.filter(o=>!hidden.has(o.p))}
  }
  return {tile,clear:()=>drafts.clear()}
}

export function growTile(seed:number,bed:Bed,x:number,z:number,excluded?:PlantFilter) {
  return nursery(seed,bed,excluded).tile(x,z)
}
