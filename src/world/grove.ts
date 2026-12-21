import { fringeGrowth, type Vase } from './epifauna.ts'
import { discharge } from './springs.ts'
import { framework } from './framework.ts'
import { dist2, smooth, vec, type Vec } from '../core/math.ts'
import { frozen } from './frost.ts'
import { outgrowth } from './understory.ts'
import { forestPlant, frondLength, fronds } from './kelp.ts'
import { core, screens, type CoreList } from './umbra.ts'
import { bushes, type Bush } from './pocillopora.ts'
import { boundary, colony, outcrop, smallGrowth } from './colonies.ts'
import { TILE, type Bed } from './ocean.ts'
import { nursery, type Anchorage, type CanopyLimit, type Garden, type Plant, type PlantFilter } from './garden.ts'
import type { Obstacles } from './solids.ts'
import type { Batches } from '../render/batches.ts'
import type { Quality } from '../render/quality.ts'

type Cell = { garden: Garden, forest:Plant[], rocks:CoreList, mid: Vec, radius: number, release: () => void }
export class Grove {
  tiles = new Map<string,Cell>()
  seed: number
  bed: Bed
  obstacles: Obstacles
  grow: ReturnType<typeof nursery>
  nearest: Plant[] = []
  visibleBushes:Bush[]=[]
  visibleVases:Vase[]=[]
  private outlines=new Set<70|300>()

  constructor(seed: number, bed: Bed, obstacles: Obstacles, filter?: PlantFilter,
              limit?:CanopyLimit,anchorage?:Anchorage) {
    this.seed = seed
    this.bed = bed
    this.obstacles = obstacles
    this.grow = nursery(seed,bed,filter,limit,anchorage)
  }

  update(eye: Vec) {
    const a = Math.floor(eye.x/TILE), b = Math.floor(eye.z/TILE)
    const todo: {x:number,z:number,k:string,d:number}[] = []
    for(let x=a-3;x<=a+3;x++) for(let z=b-3;z<=b+3;z++){
      const k = x+','+z
      const d = Math.hypot((x+.5)*TILE-eye.x,(z+.5)*TILE-eye.z)
      if (d<97 && !this.tiles.has(k)) todo.push({x,z,k,d})
    }
    todo.sort((a,b)=>a.d-b.d)
    for (const {x,z,k,d} of todo) {
      const garden = this.grow.tile(x,z)
      const {lo,hi} = garden
      const mid = vec((x+.5)*TILE, garden.items.length ? (lo+hi)*.5 : 0,(z+.5)*TILE)
      const radius = Math.hypot(TILE*.79,(hi-lo)*.5)
      const rocks:CoreList=[]
      for(const item of garden.items) {
        const stone=core(item)
        if(stone) rocks.push(stone)
      }
      const forest=garden.items.filter(forestPlant)
      // The three canopy shapes share the same two surface programs.
      for(const plant of forest) this.outlines.add(plant.model==='kelp'?300:70)
      this.tiles.set(k,{garden,forest,rocks,mid,radius,release:this.obstacles.include(garden.solids,true)})
      if (d>41) break
    }
    for (const [k,cell] of this.tiles) if (Math.hypot(cell.mid.x-eye.x,cell.mid.z-eye.z)>110) {
      cell.release()
      this.tiles.delete(k)
    }
  }

  // Request the small shared shapes before a nearby crown fills the
  // screen, including when the camera is well above the holdfast.
  nearForest(eye:Vec) {
    for(const cell of this.tiles.values()) {
      if(!cell.forest.length) continue
      for(const {p} of cell.forest) {
        const dx=p.x-eye.x,dz=p.z-eye.z,dy=Math.max(0,p.y-eye.y)
        if(dx*dx+dy*dy+dz*dz<64*64) return true
      }
    }
    return false
  }

  // Use immutable candidates in cell order. A tile awaiting its first
  // draw must give the same answer as one visited an hour earlier.
  refuge(home:Vec) {
    let best:Vec|undefined,score=Infinity
    const range=9
    for(let x=Math.floor((home.x-range)/TILE);x<=Math.floor((home.x+range)/TILE);x++) {
      for(let z=Math.floor((home.z-range)/TILE);z<=Math.floor((home.z+range)/TILE);z++) {
        const garden=this.tiles.get(x+','+z)?.garden??this.grow.tile(x,z)
        for(const a of garden.items) {
          if(a.size<.48 || !['antler','ember','violet'].includes(a.model)) continue
          const host=a.tissue??a
          const top=boundary(a)?.r.y??host.size*.71
          const p=vec(host.p.x,host.p.y+top+.77,host.p.z)
          const d=dist2(home,p)
          if(d>range*range || p.y> -1.74 || p.y< -20 || p.y<this.bed(p.x,p.z)+.94) continue
          const cost=d-6*Math.min(a.size,1.8)+(a.model==='violet'?5:0)
          if(cost<score) {score=cost;best=p}
        }
      }
    }
    return best
  }

  columns(eye:Vec,reach=22) {
    const columns=[]
    for(const {mid,garden} of this.tiles.values()) {
      if(Math.hypot(eye.x-mid.x,eye.z-mid.z)>TILE*.72+reach) continue
      for(const a of garden.items) {
        if(a.model!=='kelp' && a.model!=='canopy') continue
        if((a.p.x-eye.x)**2+(a.p.z-eye.z)**2>reach*reach) continue
        const height=forestPlant(a)?frondLength(a):a.size
        if(a.p.y-7<eye.y && a.p.y+height+6>eye.y)
          columns.push({p:a.p,height,radius:Math.min(3.3,.26+height*.137)})
      }
    }
    return columns
  }

  draw(batches: Batches, quality: Quality, time: number) {
    const {r} = batches
    if(r.assets.outlines?.bytes===0 && this.nearForest(r.eye)) void r.assets.outlines.request()
    if(this.outlines.size && !r.assets.pending) {
      for(const base of this.outlines) r.assets.anticipate?.(base)
      this.outlines.clear()
    }
    this.nearest.length = 0
    this.visibleBushes.length=0
    this.visibleVases.length=0
    const rocks:CoreList=[]
    for(const cell of this.tiles.values()) if(cell.rocks.length) rocks.push(...cell.rocks)
    const cones=screens(rocks,r)
    for (const {mid,radius,garden} of this.tiles.values()) {
      if (!garden.items.length || !(r.visible(mid,radius) || r.casts(mid,radius))) continue
      for (const plant of garden.items) {
        const host=plant.tissue??plant.fringe??plant
        const d2 = dist2(r.eye,host.p)
        if(plant.understory) {
          if(d2<49*49) outgrowth(r,plant.understory,plant.priority>quality.density,garden.crowded)
          continue
        }
        const reach = Math.min(82,(plant.fringe??plant).size*32+14,r.reach*.88)
        if (d2>reach*reach) continue
        const sparse=!plant.fixed && plant.priority>quality.density
        if (sparse && d2>144 && !forestPlant(plant)) continue
        const fade = 1-smooth(.64,1,d2/(reach*reach))
        const growth = plant.fixed ? 1 : 1+.085*Math.sin(time*.0013+plant.phase)
        if(plant.model==='vent') {
          discharge(r,plant,fade,d2,this.seed,time)
          if(d2<324) this.nearest.push(plant)
          continue
        }
        if(plant.life) fringeGrowth(batches,plant,plant.life,d2,d2/(reach*reach),cones,this.visibleVases)
        if(plant.bushes) bushes(r,plant.bushes,fade,cones,this.visibleBushes)
        if(plant.foot && !framework(r,plant.foot,fade)) batches.add(plant.foot,fade,plant.foot.size*.556)
        if(plant.debris && d2<400) {
          const factor=fade*(1-smooth(169,400,d2))
          for(const chip of plant.debris) if(!framework(r,chip,factor)) batches.add(chip,factor,chip.size*.585)
        }
        const shallowRock = plant.model==='boulder' && plant.p.y> -35
        const drawn=plant.model==='frost' ? frozen(r,plant,fade,d2) :
          fronds(r,plant,fade,growth,sparse) || colony(r,host,fade*growth,d2)
        if(!drawn && !forestPlant(plant)) {
          const item=shallowRock ? {...plant,model:outcrop(plant.p,plant.phase)} : smallGrowth(host)
          batches.add(item,fade*growth)
        }
        if (d2<324) this.nearest.push(plant)
      }
    }
  }

  dispose() {
    for(const tile of this.tiles.values()) tile.release()
    this.tiles.clear()
    this.grow.clear()
  }
}
