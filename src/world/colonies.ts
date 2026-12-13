import { frozenBoundary } from './frost.ts'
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
  peony:[40,[1.11,.98,1.06]],
  indigo:[40,[.39,1.16,3.78]],
  gold:[40,[1.19,2.09,.63]],
  sponge:[30,[1.,.878,.831]],
  fan:[20,[1.09,1.27,.83]],
  ember:[230,[1.037,.974,1.064]],
  antler:[10,[1.03,1.207,.978]],
  violet:[240,[.906,1.038,1.194]],
}

export function inShelf(p:Vec) { return p.x*p.x+p.z*p.z<32*32 }

export function smallGrowth(model:string,p:Vec) {
  if(!inShelf(p)) return model
  if(model==='fan') return 'plume'
  return model==='antler'?'fork':model==='ember'?'table':model==='violet'?'domes':model
}

export function outcrop(p:Vec,phase:number) {
  if(!inShelf(p)) return 'limestone'
  return phase<2?'crest':phase<4?'lip':'knoll'
}

const fields:Record<number,keyof typeof profiles>={
  10:'branch',230:'table',240:'digits',20:'fan',30:'sponge',210:'ochre',40:'whorl',50:'lobe',140:'basket',
}
const expansion=(base:number)=>base===40 ? 1.27 : 1

export function rooted(plant:Plant) {
  return inShelf(plant.p) && plant.model!=='basket' && !!morphs[plant.model]
}

function family(model:string,phase:number) {
  if(model==='sponge' && ((phase>1.71 && phase<3.59) || phase>5.48)) return 210
  return morphs[model]?.[0]
}

export function boundary(plant:Plant) {
  const {model,p,size,yaw,phase}=plant
  if(model==='frost') return frozenBoundary(plant)
  if(model!=='basket' && !inShelf(p)) return
  if(model==='boulder') {
    const stone=outcrop(p,phase)
    if(stone!=='limestone') return envelope(p,profiles[stone],size,yaw)
  }
  const base=family(model,phase)
  if(!base || (!plant.fixed && size<.74)) return
  const variation=plant.fixed?1:1.085
  return envelope(p,profiles[fields[base]],size*expansion(base)*variation,yaw)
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

// The first nursery follows the opening shelf. Keep the same generation
// and collision anchors, including when detailed art is still streaming.
export function colony(r:Renderer,plant:Instance & {fixed?:boolean},scale:number,distanceSq:number) {
  const {p,model,size,yaw,phase,tone}=plant
  if(model==='bells') return feather(r,plant,scale,distanceSq)
  const variant=morphs[model]
  if(!variant || (model!=='basket' && !inShelf(p))) return false
  const base=family(model,phase)
  const extent=size*scale*expansion(base)
  const pixels=extent*r.canvas.height/(2*r.sy*Math.sqrt(Math.max(.01,distanceSq)))
  if(pixels<27 || !r.visible(p,extent*1.35)) return false
  const palette=variant[1]
  // Less exposed satellite growth includes russet and ochre morphs.
  const tint=model==='sponge' && !plant.fixed ?
    (phase>3.9 ? [.64,.43,1.63] : phase<1.6 ? [1.09,.41,.53] : [.74,1.29,.93]) : palette
  const coverage=pixels*(model==='sponge' ? .625 : 1.)
  const pigment=[tint[0]*tone,tint[1]*tone*(1+.28*Math.sin(phase)),tint[2]*tone*(1+.31*Math.cos(phase))]
  const offset=sub(p,r.eye)
  const fan=model==='fan'
  if(fan || base===10 || base===230 || base===240) {
    // The near fan resolves individual feeding polyps. Keep the curved
    // skeleton until those features approach a pixel on the screen.
    const start=fan?304:152,span=fan?66:24
    if(coverage>=start+span)
      return r.assets.budding(base,0,offset,yaw,extent,pigment,fan)
    if(coverage>start)
      return r.assets.budding(base,(coverage-start)/span,offset,yaw,extent,pigment,fan)
    if(coverage>61 && coverage<71)
      return r.assets.budding(base+1,(coverage-61)/10,offset,yaw,extent,pigment,fan)
    return r.assets.budding(base+(coverage>=71?1:2),0,offset,yaw,extent,pigment,fan)
  }
  const id=base+(coverage>164?0:coverage>66?1:2)
  return r.assets.plant(id,offset,yaw,extent,pigment)
}
