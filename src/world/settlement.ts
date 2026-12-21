import { TAU, vec } from '../core/math.ts'
import { noise, random } from '../core/random.ts'
import type { Instance } from '../render/batches.ts'
import { atArch } from './arch.ts'
import { edgeGrip, tableBearing } from './table-lean.ts'
import { cragHeight, crown, stoneSeeds } from './limestone.ts'
import { bearsGrowth, encrust } from './epifauna.ts'
import { footholds } from './pocillopora.ts'
import { boundary, lowScroll, outcrop, rooted } from './colonies.ts'
import { ellipsoid, type Solid } from './solids.ts'
import { envelope } from './envelope.ts'
import { profiles } from './profiles.ts'
import type { Bed } from './ocean.ts'
import type { Anchorage, Garden, Plant, PlantFilter } from './garden.ts'

type Ledge = {
  x:number
  y:number
  z:number
  size:number
  c:number
  s:number
} & ({seed:number} | {tall:boolean})

export function ledges(gardens:Garden[]) {
  const stones:Ledge[]=[]
  for(const g of gardens) for(const p of g.items) {
    if(p.model!=='boulder' && p.model!=='pillar') continue
    const kind=outcrop(p.p,p.phase)
    const base={...p.p,size:p.size,c:Math.cos(p.yaw),s:Math.sin(p.yaw)}
    if(kind==='limestone' || p.model==='pillar') stones.push({...base,tall:p.model==='pillar'})
    else stones.push({...base,seed:stoneSeeds[kind]})
  }
  return stones
}

export function substrate(bed:Bed,stones:Ledge[],x:number,z:number,legacy=false) {
  let y=bed(x,z)
  for(const a of stones) {
    const dx=(x-a.x)/a.size,dz=(z-a.z)/a.size
    if(dx*dx+dz*dz>2.25 || y>a.y+1.15*a.size) continue
    const u=dx*a.c-dz*a.s,v=dx*a.s+dz*a.c
    const top='tall' in a ? cragHeight(a.tall,u,v) : crown(a.seed,u,v,legacy)
    y=Math.max(y,a.y+top*a.size)
  }
  return y
}

// Generation one surveyed a compact reef in the opening channel.
// Keep its eligibility and coordinates unchanged. Elsewhere the bed
// proposal itself is the survey station, including on steep flanks.
const channel=(p:{x:number,z:number})=>p.x*p.x+p.z*p.z<32*32

function ledgeHeight(bed:Bed,stones:Ledge[],x:number,z:number,width:number,probe:boolean,legacy=false) {
  const h=substrate(bed,stones,x,z,legacy)
  let rim=h,cliff=false
  if(probe) for(let i=0;i<8;i++) {
    const angle=i*TAU/8
    const top=substrate(bed,stones,x+.241*width*Math.cos(angle),z+.241*width*Math.sin(angle),legacy)
    if(top<h-.409*width || top>h+.235*width) cliff=true
    rim=Math.max(rim,top)
  }
  return {h,rim,cliff}
}

// A small change in radius can displace a colony several metres
// down a cliff. When a base straddles that break, look for
// the previous stratum within the width of the foot. Keep the survey
// station in place and move the solid, skeleton and tissue together.
function grip(bed:Bed,near:Ledge[],x:number,z:number,base:number,high:boolean,exclude?:PlantFilter) {
  const centre=ledgeHeight(bed,near,x,z,base,!high)
  const home={x,z,...centre}
  if(!near.length || (!high && !centre.cliff)) return home
  const layer=substrate(bed,near,x,z,true)
  const delta=layer-centre.h
  if(Math.abs(delta)<.317*base) return home
  let best=home,cost=Math.abs(delta)
  const reach=Math.min(.234*base,.241)
  for(const a of near) {
    const dx=a.x-x,dz=a.z-z
    const d=Math.hypot(dx,dz)
    if(d<.364*a.size || d>1.5*a.size+reach) continue
    for(let i=1;i<=6;i++) {
      const shift=reach*i/6,k=Math.sign(delta)*shift/d
      const u=x+dx*k,v=z+dz*k
      const h=substrate(bed,near,u,v)
      const loss=Math.abs(layer-h)+.72*shift
      if(loss>=cost || exclude?.(vec(u,h,v))) continue
      best={x:u,z:v,...ledgeHeight(bed,near,u,v,base,!high)}
      cost=loss
    }
  }
  return best
}

function footing(source:Plant,bed:Bed,stones:Ledge[],surveyed:boolean,exclude?:PlantFilter,
                 anchorage?:Anchorage) {
  const {p:{x,y,z},size,model,phase}=source
  const floor=bed(x,z),high=y>floor+.2*size
  const broad=model==='antler' || model==='violet' || model==='ember'
  const width=model==='fan'?.64:model==='sponge'?1.09:model==='lobe'?1.18:1.
  const base=size*width*(.95+.171*Math.sin(3.185*phase))
  const near=stones.filter(a=>(a.x-x)**2+(a.z-z)**2<(a.size*1.5+.25*base)**2)
  const tube=model==='sponge'
  const buried=(model==='fan'?.008:tube?.032:.051)*size
  const shoulder=(tube?.034:.133)*base
  let station=source.p
  if(surveyed) {
    const old=near.filter(a=>'seed' in a && channel(a))
    if(!high && old.some(a=>(a.x-x)**2+(a.z-z)**2<(a.size*.416+size*.17)**2)) return
    const {h,rim,cliff}=ledgeHeight(bed,old,x,z,base,!high,true)
    const stock=h+Math.max(0,rim-h-shoulder)
    if(cliff || stock-buried+size*1.09>-.52) return
    station=vec(x,stock-buried,z)
  }
  // Refit the living tissue and its mineral foot to the visible stone.
  const {x:u,z:v,h:top,rim,cliff}=grip(bed,near,x,z,base,high,exclude)
  if(anchorage && !anchorage(u,v,top,base)) return
  // On bare ground the low, inclined scrolls already have a broad
  // foot in contact with the bed. Raising that foot like the taller
  // species exposes a column and changes their original eye clearance.
  if(lowScroll(source) && u===x && v===z && top===floor) {
    const foot={
      p:vec(x,y+.083*size,z),size:size*.827,yaw:source.yaw,pitch:source.pitch,
      phase,tone:source.tone*.596,model:phase<2.38?'rubble':phase<4.17?'spur':'talus',
    } as const
    return {...source,foot,tissue:source}
  }
  const stock=Math.max(top,rim-shoulder)
  const widthAtBed=base*(cliff?.723:broad?1.362:1)
  const rise=high || top>y+.184*size ? 0 : widthAtBed*(.143+.042*Math.sin(phase*2.077)+(broad?.013:0))
  let cap=Math.max(top+rise,cliff?top+.047*base:stock)
  let root=vec(u,cap-buried,v)
  const extent=Math.min(size,Math.max(.01,(-.52-root.y)/1.11))
  const pad=Math.min(widthAtBed,extent*1.68)
  const table=!surveyed && model==='ember'
  let {yaw,pitch}=source
  if(table) {
    const rocks=stones.filter(a=>(a.x-u)**2+(a.z-v)**2<(a.size*1.5+.54*size)**2)
    const surface=rocks.length ? (x:number,z:number)=>substrate(bed,rocks,x,z) : undefined
    const onBed=top===(u===x && v===z?floor:bed(u,v))
    const wall=rocks.some(a=>'tall' in a)
    const fit=tableBearing(source,root,bed,onBed,surface,wall)
    yaw=fit.yaw
    pitch=fit.pitch
    if(fit.exposed) root.y=Math.max(root.y,Math.min(cap,-.52-extent*1.11))
    if(fit.exposed && surface && u===x && v===z && wall) {
      const seat=edgeGrip(source,root,pad,fit,surface,exclude)
      const next=seat.crowded?atArch(seat,source,rocks,bed,surface,pad,exclude):seat
      yaw=next.pose.yaw
      pitch=next.pose.pitch
      if(next.root!==root) {
        root=next.root
        cap=root.y
      }
    }
  }
  const foot={
    p:vec(root.x,cap-.013*pad,root.z),size:pad,yaw:yaw+(pitch?0:phase),
    pitch,phase,tone:source.tone,
    model:phase<2.38?'rubble':phase<4.17?'spur':'talus',
  } as const
  // Where the new skin runs higher, a little more of the buried
  // stem can stay inside the mineral foot without moving the crown.
  if(surveyed && top>y+.184*size && station.y<root.y)
    root.y=Math.min(root.y,Math.max(station.y,foot.p.y-.081*pad))
  const tissue={...source,p:root,size:extent,yaw,pitch}
  return {...source,p:station,foot,tissue}
}

// Low extensions of an older skeleton emerge through the sand in
// irregular lobes. Follow the local bed in the long direction. Skip
// water, steep edges and areas already occupied by a high ledge.
function skirting(a:Plant,bed:Bed,near:Ledge[],pieces:Instance[],solids:Solid[],exclude?:PlantFilter) {
  if(!a.foot || a.size<.81) return
  const {x,z}=a.foot.p
  const {phase}=a
  const rng=random(419+phase*1e7)
  const width=a.foot.size
  // Adjacent colonies share a bedding direction. Most fragments
  // belong to one worn edge. A few survive under the opposite lip.
  const axis=3.17*noise(772,x,z,9.72)+.761*noise(719,x,z,2.77)
  const face=rng()>.5?1:-1
  const n=Math.floor(3.36+3.61*rng()+width*1.791)
  const shift=(rng()-.5)*.617
  for(let i=0;i<n;i++) {
    const side=i<n*.722?face:-face
    const across=side*width*(.243+.273*rng()**1.33)
    const reach=width*(shift+1.267*(rng()-.5))*(i%4===1?1.23:.813)
    const u=x+reach*Math.sin(axis)+across*Math.cos(axis)
    const v=z+reach*Math.cos(axis)-across*Math.sin(axis)
    const size=Math.min(1.262,width*(.178+.511*rng()**1.461))
    const along=axis+(rng()-.5)*1.246+(rng()>.5?Math.PI:0)
    const dx=Math.sin(along)*size*.359,dz=Math.cos(along)*size*.359
    const tone=.76+.398*rng(),shape=rng()
    const h=bed(u,v),p=vec(u,h+.009*size,v)
    if(p.y>-.531-size*.296 || exclude?.(p) || substrate(bed,near,u,v)>h+.073*size) continue
    const lo=bed(u-dx,v-dz),hi=bed(u+dx,v+dz)
    if(Math.abs(hi-lo)>size*.278 || Math.abs(h-(hi+lo)*.5)>.072*size) continue
    // The long axis can track a contour while the ground drops away
    // across the short one. Do not suspend a flat chip on its edge.
    const left=bed(u+dz*.55,v-dx*.55),other=bed(u-dz*.55,v+dx*.55)
    if(Math.max(Math.abs(left-h),Math.abs(other-h))>size*.156) continue
    const tilt=Math.atan((lo-hi)/(.718*size))
    const model=shape<.33?'marl':shape<.67?'spar':'ledge'
    pieces.push({p,size,yaw:along,pitch:tilt,tone,phase,model})
    solids.push(envelope(p,profiles[model],size,along,tilt))
  }
}

// Storm rubble gathers in patches near older skeletons. Each loose
// piece finds the exposed mesh under its own centre, even across a tile
// seam. Breakage is independent of the population's random stream.
function debris(source:Plant,bed:Bed,stones:Ledge[],solids:Solid[],exclude?:PlantFilter):Instance[]|undefined {
  const rock=source.model==='boulder'
  const {size,phase}=source
  const p=source.tissue?.p??source.p
  if(size<.61 || (!rock && !source.foot)) return
  const rng=random(phase*1e8)
  const n=Math.floor((rock?13:2)+size*(rock?9:5)*rng())
  const pieces:Instance[]=[]
  const near=stones.filter(a=>(a.x-p.x)**2+(a.z-p.z)**2<(a.size*1.5+1.62*size)**2)
  skirting(source,bed,near,pieces,solids,exclude)
  const arc=rng()*TAU
  for(let i=0;i<n;i++) {
    const a=arc+(i<n*.51?rng()*1.587:rng()*TAU)
    const d=size*((rock?.773:.234)+rng()**1.43*(rock?.753:.48))
    const x=p.x+d*Math.cos(a),z=p.z+d*Math.sin(a)
    const y=substrate(bed,near,x,z)
    const span=.065+Math.min(1.813,size)*(.027+rng()**2*(rock?.286:.177))
    const yaw=rng()*TAU,shape=rng(),tone=.624+rng()*.549
    if(y>-.54-span*.26 || (rock && y>p.y+.45*size)) continue
    const dx=Math.sin(yaw)*span*.32,dz=Math.cos(yaw)*span*.32
    if(Math.abs(y-substrate(bed,near,x+dx,z+dz))>span*.31 ||
      Math.abs(y-substrate(bed,near,x-dx,z-dz))>span*.31) continue
    if(Math.abs(y-substrate(bed,near,x+dz*.72,z-dx*.72))>span*.178 ||
      Math.abs(y-substrate(bed,near,x-dz*.72,z+dx*.72))>span*.178) continue
    const model=shape<.28?'gravel':shape<.737?'hash':'chip'
    const point=vec(x,y-.031*span,z)
    if(!exclude?.(point)) pieces.push({model,p:point,size:span,yaw,phase,tone,pitch:0})
  }
  if(pieces.length) return pieces
}

// Work from immutable proposals. Remove a displaced hull and reinsert its
// measured geometry at the accepted elevation. A rejected bud leaves no
// invisible blocker or selectable object behind.
export function settle(input:Garden,bed:Bed,stones:Ledge[],exclude?:PlantFilter,opening=true,
                       anchorage?:Anchorage):Garden {
  const items:Plant[]=[]
  const old=new Set(input.items.filter(rooted).map(a=>a.p))
  const solids=input.solids.filter(a=>!old.has(a.p))
  let hi=input.hi
  for(const raw of input.items) {
    if(!old.has(raw.p)) {
      if(bearsGrowth(raw)) {
        const neighbours=stones.filter(a=>a.x!==raw.p.x || a.z!==raw.p.z)
          .filter(a=>(a.x-raw.p.x)**2+(a.z-raw.p.z)**2<(1.45*(raw.size+a.size)+.61)**2)
        const life=encrust(raw,(x,z)=>substrate(bed,neighbours,x,z),exclude,solids)
        items.push({...raw,life})
      } else if(!raw.recruits) items.push(raw)
      else {
        const bushes=footholds(raw,bed).filter(a=>!exclude?.(a.center))
        for(const b of bushes) {
          const r=b.size*.219
          solids.push(ellipsoid(b.center,vec(r,r,r)))
        }
        items.push({...raw,debris:debris(raw,bed,stones,solids,exclude),bushes})
      }
      continue
    }
    const a=footing(raw,bed,stones,opening && channel(raw.p),exclude,anchorage)
    if(!a) continue
    items.push({...a,debris:debris(a,bed,stones,solids,exclude)})
    hi=Math.max(hi,a.tissue.p.y+1.6*a.tissue.size)
    const hull=boundary(a)
    if(hull) {
      solids.push(hull)
      const {p,model,size,yaw,pitch}=a.foot
      solids.push(envelope(p,profiles[model],size,yaw,pitch))
    }
  }
  return {items,solids,lo:input.lo,hi}
}
