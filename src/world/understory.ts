import { dist2, offset, smooth, sub, TAU, vec, type Vec } from '../core/math.ts'
import { noise, random } from '../core/random.ts'
import type { Renderer } from '../render/renderer.ts'
import type { Garden, Plant, PlantFilter } from './garden.ts'
import { TILE, type Bed } from './ocean.ts'
import { forestPlant } from './kelp.ts'
import { beam, type Solid } from './solids.ts'

interface Seat {
  p:Vec
  yaw:number
  pitch:number
  size:number
  tone:number
  warmth:number
  palm?:ReturnType<typeof recruit>
}

// The hard rim supports a patchy second storey. Leave the basal
// outcrop to the main host. Use a separate draw for each rock so
// skipping a masked ledge does not move its neighbours.
function recruit(i:number,stem:ReturnType<typeof seat>,seed:number) {
  const {p,size,yaw,pitch}=stem
  if(!i || size<.607 || Math.abs(pitch)>.809 || p.y> -3.7) return
  const draw=random(seed+i*541)
  const shelter=noise(3417,p.x,p.z,6.4)
  if(draw()>.453+.397*shelter) return
  const reach=(.428+.801*draw()**.86)*Math.sqrt(size)
  const h=.076*size
  const out=h*Math.sin(pitch)
  const site=offset(p,out*Math.sin(yaw),h*Math.cos(pitch),out*Math.cos(yaw))
  return {site,reach,turn:yaw+(draw()-.5)*4.2}
}

// Follow the same piecewise linear surface as the diver. The local X
// axis of the ledge runs along a contour. Local Z dips into the slope.
function seat(x:number,z:number,size:number,bed:Bed,yaw:number,sink:number) {
  const a=.29*size
  const dx=bed(x+a,z)-bed(x-a,z),dz=bed(x,z+a)-bed(x,z-a)
  const rise=Math.hypot(dx,dz)/(2*a)
  const angle=Math.atan2(-dx,-dz)
  const flip=yaw>Math.PI
  const variance=.21/(.075+rise)
  const strike=angle+(flip?Math.PI:0)+variance*(yaw/Math.PI-(flip?1.5:.5))
  const pitch=(flip?-1:1)*Math.atan(rise)
  const p=vec(x,bed(x,z)-size*sink,z)
  return {p,yaw:strike,pitch,size}
}

// Keep some grass on softly inclined sediment next to an exposed
// anchor. Never grow the grass through the centre of its holdfast.
export function fringe(a:Plant,bed:Bed,rock:number,vigour:number,excluded?:PlantFilter) {
  if(vigour>.929 || a.p.y< -49 || rock>.53+.22*Math.cos(a.phase)) return
  const size=a.size*(.438+.162*Math.sin(3.1*a.phase))
  const gap=.781+.362*size
  for(let i=0;i<3;i++){
    const x=a.p.x+Math.cos(a.yaw+2.4*i)*gap,z=a.p.z+Math.sin(a.yaw+2.4*i)*gap
    const y=bed(x,z)
    if(y+size*1.5>-.62 || Math.abs(y-a.p.y)>.39*gap) continue
    const p=vec(x,y-.033*size,z)
    if(excluded?.(p)) continue
    const step=.357*size
    if(Math.abs(bed(x-step,z)-y)>.129*size || Math.abs(bed(x+step,z)-y)>.129*size ||
      Math.abs(bed(x,z-step)-y)>.129*size || Math.abs(bed(x,z+step)-y)>.129*size) continue
    return {p,size}
  }
}

export function ledgePatch(a:Plant,bed:Bed,solids:Solid[],excluded?:PlantFilter,vigour=1) {
  const rand=random(a.phase*1e8)
  const out:Seat[]=[]
  const count=1+Math.round((5+Math.floor(rand()*9))*vigour**2)
  const reach=1.684+rand()*1.417
  for(let i=0;i<count;i++) {
    const angle=a.yaw+i*2.399963+rand()*.89
    const d=i===0?0:.441+reach*(i+rand())/count
    const size=i===0?1.17+rand()*.64:.493+rand()**1.51*1.124
    const x=a.p.x+d*Math.cos(angle),z=a.p.z+d*Math.sin(angle)
    const stem=seat(x,z,size,bed,rand()*TAU,i===0?.078:rand()*.079-.012)
    const tone=.69+rand()*.52,warmth=rand()
    if(stem.p.y>-.5-size || excluded?.(stem.p)) continue
    const palm=recruit(i,stem,a.phase*1e7)
    out.push({...stem,tone,warmth,palm:palm && !excluded?.(palm.site)?palm:undefined})
    if(size<.903) continue
    const dx=.271*size*Math.cos(stem.yaw),dz=-.271*size*Math.sin(stem.yaw)
    solids.push(beam(offset(stem.p,dx,0,dz),offset(stem.p,-dx,0,-dz),.159*size))
  }
  return out
}

// Read the immutable proposals on both sides of a tile boundary. A
// palm cannot recruit inside a giant's holdfast. Between neighbours
// the larger potential crown has priority, independent of load order.
export function crowdedSites(garden:Garden,lookup:(x:number,z:number)=>Garden) {
  const shaded=new Set<Vec>()
  const beds=new Map<string,{giants:Plant[],rivals:Seat[]}>()
  function candidates(x:number,z:number) {
    const k=x+','+z,old=beds.get(k)
    if(old) return old
    const {items}=lookup(x,z)
    const local={giants:items.filter(forestPlant),rivals:items.flatMap(a=>a.understory??[])}
    beds.set(k,local)
    return local
  }
  for(const host of garden.items) for(const a of host.understory??[]) {
    if(!a.palm) continue
    const {site:p,reach}=a.palm
    // Parents scatter outcrops at most 3.55 metres from their axis.
    for(let x=Math.floor((p.x-5.5)/TILE);x<=Math.floor((p.x+5.5)/TILE);x++) {
      for(let z=Math.floor((p.z-5.5)/TILE);z<=Math.floor((p.z+5.5)/TILE);z++) {
        const {giants,rivals}=candidates(x,z)
        if(giants.some(b=>(b.p.x-p.x)**2+(b.p.z-p.z)**2<(.329+.524*reach)**2) ||
          rivals.some(b=>b.palm && b.palm.reach>reach &&
            dist2(p,b.palm.site)<(.413*(reach+b.palm.reach))**2)) shaded.add(a.p)
      }
    }
  }
  return shaded
}

export function outgrowth(r:Renderer,patch:Seat[],sparse:boolean,crowded?:ReadonlySet<Vec>) {
  const scale=r.canvas.height/(2*r.sy)
  for(const stem of patch) {
    const {p,size,yaw,pitch,tone,warmth}=stem
    const palm=stem.palm && !crowded?.has(p)?stem.palm:undefined
    const d2=dist2(p,r.eye)
    if(d2>32*32) continue
    const radius=palm?Math.max(.729*size,.1*size+1.72*palm.reach):.729*size
    if(!r.visible(p,radius)) continue
    const coverage=scale*size/Math.max(.21,Math.sqrt(d2))
    const fade=smooth(17,32,coverage)*(1.-smooth(23*23,32*32,d2))
    if(!fade) continue
    // Use projected size for both transitions. Shadows use just the
    // coarser geometry and the same tilt throughout each overlap.
    const near=sparse?536:314
    const mid=sparse?187:102
    const tier=coverage>near?0:coverage>mid?1:2
    const cut=tier===0?(coverage-near)/64:tier===1?(coverage-mid)/23:0
    const tint=[tone*(.738+.652*warmth),tone*(1.061-.213*warmth),tone*(.811+.242*warmth)]
    r.assets.budding(4010+tier,cut>=1?0:cut,sub(p,r.eye),yaw,size*fade,tint,false,pitch)
    if(palm) {
      const {site,turn,reach}=palm
      const span=coverage*reach/size
      const high=sparse?394:231,lower=sparse?127:71
      const level=span>high?0:span>lower?1:2
      const blend=level===0?(span-high)/51:level===1?(span-lower)/18:0
      const color=[tone*(.679+.641*warmth),tone*(1.29-.311*warmth),tone*(.846+.512*warmth)]
      const root=offset(p,(site.x-p.x)*fade,(site.y-p.y)*fade,(site.z-p.z)*fade)
      r.assets.budding(4020+level,blend>=1?0:blend,sub(root,r.eye),turn,reach*fade,color,true)
    }
  }
}
