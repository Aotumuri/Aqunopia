import { TAU, vec } from '../core/math.ts'
import { noise, random } from '../core/random.ts'
import type { Instance } from '../render/batches.ts'
import { crown, stoneSeeds } from './limestone.ts'
import { footholds } from './pocillopora.ts'
import { boundary, outcrop, rooted } from './colonies.ts'
import { ellipsoid, type Solid } from './solids.ts'
import { envelope } from './envelope.ts'
import { profiles } from './profiles.ts'
import type { Bed } from './ocean.ts'
import type { Garden, Plant, PlantFilter } from './garden.ts'

interface Ledge {
  x:number
  y:number
  z:number
  size:number
  seed:number
  c:number
  s:number
}

export function ledges(gardens:Garden[]) {
  const stones:Ledge[]=[]
  for(const g of gardens) for(const p of g.items) {
    if(p.model!=='boulder') continue
    const kind=outcrop(p.p,p.phase)
    if(kind==='limestone') continue
    stones.push({...p.p,size:p.size,seed:stoneSeeds[kind],c:Math.cos(p.yaw),s:Math.sin(p.yaw)})
  }
  return stones
}

export function substrate(bed:Bed,stones:Ledge[],x:number,z:number) {
  let y=bed(x,z)
  for(const a of stones) {
    const dx=(x-a.x)/a.size,dz=(z-a.z)/a.size
    if(dx*dx+dz*dz>2.25 || y>a.y+a.size) continue
    const top=crown(a.seed,dx*a.c-dz*a.s,dx*a.s+dz*a.c)
    y=Math.max(y,a.y+top*a.size)
  }
  return y
}

// Generation one surveyed a compact reef in the opening channel.
// Keep its eligibility and coordinates unchanged. Elsewhere the bed
// proposal itself is the survey station, including on steep flanks.
const channel=(p:{x:number,z:number})=>p.x*p.x+p.z*p.z<32*32

function footing(source:Plant,bed:Bed,stones:Ledge[],surveyed:boolean) {
  const {p:{x,y,z},size,model,phase}=source
  const high=y>bed(x,z)+.2*size
  const broad=model==='antler' || model==='violet' || model==='ember'
  const width=model==='fan'?.64:model==='sponge'?1.09:model==='lobe'?1.18:1.
  const base=size*width*(.95+.171*Math.sin(3.185*phase))
  const near=stones.filter(a=>(a.x-x)**2+(a.z-z)**2<(a.size*1.5+.25*base)**2)
  const old=surveyed?near.filter(channel):near
  if(surveyed && !high && old.some(a=>(a.x-x)**2+(a.z-z)**2<(a.size*.416+size*.17)**2)) return
  const h=substrate(bed,old,x,z)
  let rim=h,cliff=false
  if(!high) for(let i=0;i<8;i++) {
    const angle=i*TAU/8
    const top=substrate(bed,old,x+.241*base*Math.cos(angle),z+.241*base*Math.sin(angle))
    if(top<h-.409*base || top>h+.235*base) {
      if(surveyed) return
      cliff=true
    }
    rim=Math.max(rim,top)
  }
  const tube=model==='sponge'
  const buried=(model==='fan'?.008:tube?.032:.051)*size
  const stock=h+Math.max(0,rim-h-(tube?.034:.133)*base)
  if(surveyed && stock-buried+size*1.09>-.52) return
  const station=surveyed?vec(x,stock-buried,z):source.p
  // A narrow foot can grip a steep lip. Broad open beds expose more of
  // the older skeleton. Keep the visible colony and solid on one axis.
  const top=surveyed && near.length!==old.length?substrate(bed,near,x,z):h
  const widthAtBed=base*(cliff?.723:broad?1.362:1)
  const rise=high || top>y+.184*size ? 0 : widthAtBed*(.143+.042*Math.sin(phase*2.077)+(broad?.013:0))
  const cap=Math.max(top+rise,cliff?h+.047*base:stock)
  const root=vec(x,cap-buried,z)
  const extent=Math.min(size,Math.max(.01,(-.52-root.y)/1.11))
  const pad=Math.min(widthAtBed,extent*1.68)
  const foot={
    p:vec(x,cap-.013*pad,z),size:pad,yaw:source.yaw+phase,pitch:0,phase,tone:source.tone,
    model:phase<2.38?'rubble':phase<4.17?'spur':'talus',
  } as const
  const tissue={...source,p:root,size:extent}
  return {...source,p:station,foot,tissue}
}

// Low extensions of an older skeleton emerge through the sand in
// irregular lobes. Follow the local bed in the long direction. Skip
// water, steep edges and areas already occupied by a high ledge.
function skirting(a:Plant,bed:Bed,near:Ledge[],pieces:Instance[],solids:Solid[],exclude?:PlantFilter) {
  if(!a.foot || a.size<.81) return
  const {p:{x,z},phase}=a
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
  const {size,p,phase}=source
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
    const model=shape<.28?'gravel':shape<.737?'hash':'chip'
    const point=vec(x,y-.031*span,z)
    if(!exclude?.(point)) pieces.push({model,p:point,size:span,yaw,phase,tone,pitch:0})
  }
  if(pieces.length) return pieces
}

// Work from immutable proposals. Remove a displaced hull and reinsert its
// measured geometry at the accepted elevation. A rejected bud leaves no
// invisible blocker or selectable object behind.
export function settle(input:Garden,bed:Bed,stones:Ledge[],exclude?:PlantFilter,opening=true):Garden {
  const items:Plant[]=[]
  const old=new Set(input.items.filter(rooted).map(a=>a.p))
  const solids=input.solids.filter(a=>!old.has(a.p))
  let hi=input.hi
  for(const raw of input.items) {
    if(!old.has(raw.p)) {
      if(!raw.recruits) items.push(raw)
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
    const a=footing(raw,bed,stones,opening && channel(raw.p))
    if(!a) continue
    items.push({...a,debris:debris(a,bed,stones,solids,exclude)})
    hi=Math.max(hi,a.tissue.p.y+1.6*a.tissue.size)
    const hull=boundary(a)
    if(hull) {
      solids.push(hull)
      const {p,model,size,yaw}=a.foot
      solids.push(envelope(p,profiles[model],size,yaw))
    }
  }
  return {items,solids,lo:input.lo,hi}
}
