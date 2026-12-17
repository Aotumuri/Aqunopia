import { table,whorl,plate } from './sections.ts'
import { inStand } from './kelp.ts'
import type { Bed } from './ocean.ts'
import { frozenBoundary } from './frost.ts'
import { cliff } from './outcrops.ts'
import { profiles } from './profiles.ts'
import { envelope } from './envelope.ts'
import { sub, type Vec } from '../core/math.ts'
import type { Renderer } from '../render/renderer.ts'
import type { Instance } from '../render/batches.ts'
import type { Plant } from './garden.ts'

type Tint = readonly [number,number,number]
const morphs: Readonly<Record<string,readonly [number,Tint]>>={
  basket:[140,[1.06,1.029,1.08]],
  lobe:[50,[1.01,1.13,.98]],
  peony:[40,[1.021,.91,1.19]],
  indigo:[40,[.532,1.049,2.64]],
  gold:[40,[1.036,1.662,.82]],
  sponge:[30,[1.,.878,.831]],
  fan:[20,[1.09,1.27,.83]],
  ember:[230,[1.037,.974,1.064]],
  antler:[10,[1.03,1.207,.978]],
  violet:[240,[.906,1.038,1.194]],
}

const proxies:Readonly<Record<string,string>>={
  fan:'plume',antler:'fork',ember:'table',violet:'domes',
  indigo:'duskScroll',peony:'roseScroll',gold:'ochreScroll',
}

const shelves:Readonly<Record<string,string>>={
  indigo:'duskPlate',peony:'rosePlate',gold:'ochrePlate',
}
const massive=[50,4210,4220,4230]
const foliose=(id:number)=>id===40 || id===4130

export function smallGrowth(item:Instance):Instance {
  const {model,p,phase}=item
  const id=family(model,phase)
  if(model==='lobe') return {...item,model:fields[id]}
  if(id===210) return {...item,model:'ochre'}
  if(!proxies[model]) return item
  const size=foliose(id)?item.size*(expansion(id,p)/.986):item.size
  return {...item,model:id===4130?shelves[model]:proxies[model],size}
}

export function outcrop(p:Vec,phase:number) {
  if(p.y<=-35) return 'limestone'
  return phase<2?'crest':phase<4?'lip':'knoll'
}

const fields:Record<number,keyof typeof profiles>={
  10:'branch',230:'table',240:'digits',20:'fan',30:'sponge',210:'ochre',40:'whorl',4130:'plate',50:'lobe',140:'basket',
  4210:'fluted',4220:'veined',4230:'furrow',
}
const expansion=(base:number,p:Vec)=>foliose(base) ? (inStand(p)?.986:1.27) : 1

// On the shaded shelf the older heel follows the local slope. The
// crown grows part way back toward the light. Preserve its azimuth.
export function shelfLean(a:Plant,bed:Bed) {
  if(!rooted(a) || !inStand(a.p)) return 0
  const {p:{x,z},yaw,size}=a
  const radius=.317*size,dx=Math.sin(yaw)*radius,dz=Math.cos(yaw)*radius
  const incline=Math.atan((bed(x-dx,z-dz)-bed(x+dx,z+dz))/(2*radius))
  return incline*(a.model==='fan'?.356:a.model==='sponge'?.488:.662)
}

export function lowScroll(plant:Plant) {
  return morphs[plant.model]?.[0]===40 && inStand(plant.p)
}

export function rooted(plant:Plant) {
  // The stand changes scroll growth and exposure, never the need to
  // fasten the underlying skeleton to a physical patch of substrate.
  return plant.model!=='basket' && !!morphs[plant.model]
}

function family(model:string,phase:number) {
  // Use the existing random phase. The survey stream and neighbouring
  // candidates do not depend on how many variants are available.
  if(model==='lobe') return massive[Math.floor(24*phase/Math.PI)&3]
  if(model==='sponge' && ((phase>1.71 && phase<3.59) || phase>5.48)) return 210
  const base=morphs[model]?.[0]
  if(base===40 && Math.cos(phase*2+.72)>.5) return 4130
  return base
}

export function boundary(plant:Plant) {
  const {model,p,size,yaw,phase,pitch}=plant.tissue??plant
  if(model==='frost') return frozenBoundary(plant)
  if(model==='pillar') return cliff(p,size,yaw,true)
  if(model==='boulder') {
    const stone=outcrop(p,phase)
    return stone==='limestone'?cliff(p,size,yaw,false):envelope(p,profiles[stone],size,yaw)
  }
  const base=family(model,phase)
  if(!base || (!plant.fixed && plant.size<.74)) return
  const variation=plant.fixed?1:1.085
  const field=base===40?whorl:base===4130?plate:base===230?table:undefined
  return envelope(p,profiles[fields[base]],size*expansion(base,p)*variation,yaw,pitch,field)
}

// Soft-bottom colonies occur in deep water beyond the reef. Keep the
// original survey key and the same bed contacts while the tissue streams.
function feather(r:Renderer,plant:Instance,scale:number,d2:number) {
  const {p,size,phase,tone,yaw}=plant
  const height=size*scale
  const lift=Math.min(.876*height,Math.max(0,r.eye.y-p.y))
  const gap=d2-lift*(2*(r.eye.y-p.y)-lift)
  const pixels=height*r.canvas.height/(2*r.sy*Math.sqrt(Math.max(.01,gap)))
  if(pixels<12 || !r.visible(p,height*1.28)) return false
  const cool=.5+.5*Math.sin(phase*2.71)
  const tint=[tone*(1.07-.42*cool),tone*(.774+.55*cool),tone*(.679+1.141*cool)]
  const offset=sub(p,r.eye)
  if(d2<Math.min(130,36*height*height)) r.burrow(offset,height)
  const tier=pixels>416?290:pixels>96?291:292
  const cut=tier===290?(pixels-416)/54:tier===291?(pixels-96)/16:0
  return r.assets.budding(tier,cut>=1?0:cut,offset,yaw,height,tint,true)
}

// Habitat selects the species. Choose its detail by projected size at
// every established site, keeping one anchor while the tissue streams.
export function colony(r:Renderer,plant:Instance & {fixed?:boolean},scale:number,distanceSq:number) {
  const {p,model,size,yaw,phase,tone}=plant
  if(model==='bells') return feather(r,plant,scale,distanceSq)
  const variant=morphs[model]
  if(!variant) return false
  const base=family(model,phase)
  const extent=size*scale*expansion(base,p)
  const pixels=extent*r.canvas.height/(2*r.sy*Math.sqrt(Math.max(.01,distanceSq)))
  if(pixels<27 || !r.visible(p,extent*1.35)) return false
  const cool=foliose(base) && inStand(p)
  const palette=cool && model==='indigo'?[.366,.811,2.327]:
    cool && model==='peony'?[.826,.638,.723]:variant[1]
  // Less exposed satellite growth includes russet and ochre morphs.
  const tint=model==='sponge' && !plant.fixed ?
    (phase>3.9 ? [.64,.43,1.63] : phase<1.6 ? [1.09,.41,.53] : [.74,1.29,.93]) : palette
  const coverage=pixels*(model==='sponge' ? .625 : 1.)
  const pigment=[tint[0]*tone,tint[1]*tone*(1+.28*Math.sin(phase)),tint[2]*tone*(1+.31*Math.cos(phase))]
  const offset=sub(p,r.eye)
  if(model==='lobe') {
    // Mute large hue shifts under green light, retaining individual
    // pigmentation along with the shelf's common exposure.
    const tint=[tone*(1+.132*Math.sin(1.91*phase)),tone*(1+.146*Math.sin(phase)),tone*(1+.175*Math.cos(phase))]
    const id=base+(pixels>242?0:pixels>76?1:2)
    const cut=id===base?(pixels-242)/100:id===base+1?(pixels-76)/34:0
    return r.assets.mantle(id,cut>=1?0:cut,offset,yaw,extent,tint,plant.pitch)
  }
  if(cool && distanceSq<256*size*size) r.burrow(offset,2.61*extent)
  if(foliose(base)) {
    // Follow the bent lip at arm's length. Use one coarse silhouette
    // for shade and a separate clock for each arriving colour layer.
    const id=base+(coverage>190?0:coverage>77?1:2)
    const cut=id===base?(coverage-190)/42:id===base+1?(coverage-77)/22:0
    return r.assets.plate(id,cut>=1?0:cut,offset,yaw,extent,pigment,plant.pitch)
  }
  const fan=model==='fan'
  if(fan || base===10 || base===230 || base===240) {
    // The near fan resolves individual feeding polyps. Keep the curved
    // skeleton until those features approach a pixel on the screen.
    const start=fan?304:152,span=fan?66:24
    const id=base+(coverage>start?0:coverage>61?1:2)
    const cut=id===base?(coverage-start)/span:id===base+1?(coverage-61)/10:0
    const lens=cut>=1?0:cut
    if(fan) return r.assets.budding(id,lens,offset,yaw,extent,pigment,true,plant.pitch)
    return r.assets.thicket(id,lens,offset,yaw,extent,pigment,plant.pitch)
  }
  const id=base+(coverage>164?0:coverage>66?1:2)
  if(plant.pitch) return r.assets.instance(id,offset,yaw,extent,pigment,'tissue',plant.pitch)
  return r.assets.plant(id,offset,yaw,extent,pigment)
}
