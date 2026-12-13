import { TAU, vec } from '../core/math.ts'
import { random } from '../core/random.ts'
import type { Instance } from '../render/batches.ts'
import { crown, stoneSeeds } from './limestone.ts'
import { footholds } from './pocillopora.ts'
import { boundary, outcrop, rooted } from './colonies.ts'
import { ellipsoid } from './solids.ts'
import type { Bed } from './ocean.ts'
import type { Garden, Plant } from './garden.ts'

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

function footing(source:Plant,bed:Bed,stones:Ledge[]) {
  const {p:{x,y,z},size,model,phase}=source
  const high=y>bed(x,z)+.2*size
  const width=model==='fan'?.64:model==='sponge'?1.09:model==='lobe'?1.18:1.
  const base=size*width*(.95+.171*Math.sin(3.185*phase))
  const near=stones.filter(a=>Math.hypot(a.x-x,a.z-z)<a.size*1.5+.25*base)
  if(!high && near.some(a=>Math.hypot(a.x-x,a.z-z)<a.size*.416+size*.17)) return
  const h=substrate(bed,near,x,z)
  let rim=h
  // Avoid a lip too thin for the pedestal or a wall which would sever
  // the basal branches. Keep the centre of every accepted colony rooted.
  if(!high) {
    for(let i=0;i<8;i++) {
      const angle=i*TAU/8
      const top=substrate(bed,near,x+.241*base*Math.cos(angle),z+.241*base*Math.sin(angle))
      if(top<h-.409*base || top>h+.235*base) return
      rim=Math.max(rim,top)
    }
  }
  const tube=model==='sponge'
  const baseY=h+Math.max(0,rim-h-(tube?.034:.133)*base)
  const buried=model==='fan'?.008:tube?.032:.051
  const p=vec(x,baseY-buried*size,z)
  if(p.y+size*1.09>-.52) return
  const foot={
    p:vec(x,baseY-.013*base,z),size:base,yaw:source.yaw+phase,pitch:0,phase,tone:source.tone,
    model:phase<2.38?'rubble':phase<4.17?'spur':'talus',
  }
  return {...source,p,foot}
}

// Storm rubble gathers in patches near older skeletons. Each loose
// piece finds the exposed mesh under its own centre, even across a tile
// seam. Breakage is independent of the population's random stream.
function debris(source:Plant,bed:Bed,stones:Ledge[]):Instance[]|undefined {
  const rock=source.model==='boulder'
  const {size,p,phase}=source
  if(size<.61 || (!rock && !source.foot)) return
  const rng=random(phase*1e8)
  const n=Math.floor((rock?13:2)+size*(rock?9:5)*rng())
  const pieces:Instance[]=[]
  const near=stones.filter(a=>Math.hypot(a.x-p.x,a.z-p.z)<a.size*1.5+1.62*size)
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
    pieces.push({model,p:vec(x,y-.031*span,z),size:span,yaw,phase,tone,pitch:0})
  }
  if(pieces.length) return pieces
}

// Work from immutable proposals. Remove a displaced hull and reinsert its
// measured geometry at the accepted elevation. A rejected bud leaves no
// invisible blocker or selectable object behind.
export function settle(input:Garden,bed:Bed,stones:Ledge[]):Garden {
  const items:Plant[]=[]
  const old=new Set(input.items.filter(rooted).map(a=>a.p))
  if(!old.size) return input
  const solids=input.solids.filter(a=>!old.has(a.p))
  let hi=input.hi
  for(const raw of input.items) {
    if(!old.has(raw.p)) {
      if(raw.model!=='boulder') items.push(raw)
      else {
        const bushes=footholds(raw,bed)
        for(const b of bushes) {
          const r=b.size*.219
          solids.push(ellipsoid(b.center,vec(r,r,r)))
        }
        items.push({...raw,debris:debris(raw,bed,stones),bushes})
      }
      continue
    }
    const a=footing(raw,bed,stones)
    if(!a) continue
    items.push({...a,debris:debris(a,bed,stones)})
    hi=Math.max(hi,a.p.y+1.6*a.size)
    const hull=boundary(a)
    if(hull) {
      solids.push(hull)
      const r=a.foot.size
      const center=vec(a.p.x,a.foot.p.y-.139*r,a.p.z)
      solids.push(ellipsoid(center,vec(.476*r,.273*r,.476*r)))
    }
  }
  return {items,solids,lo:input.lo,hi}
}
