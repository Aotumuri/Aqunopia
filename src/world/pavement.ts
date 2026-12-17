import { cell, noise, random } from '../core/random.ts'
import { smooth, TAU, vec, type Vec } from '../core/math.ts'
import { STRIDE } from '../geometry/mesh.ts'
import { STEP } from './ground.ts'
import { TILE } from './ocean.ts'
import { seat } from './lag.ts'
import type { Instance } from '../render/batches.ts'

export const extent=2
const side=extent/STEP,columns=TILE/STEP+1

// The largest companion fits under .153 m. A chip fits under .067 m.
// A coarser selection may therefore start just outside each range.
export function stoneReach(size:number) {
  const end=size>.153?15.98:size>.067?7.98:3.98
  return Math.min(end,.965+size*59)
}

// Reproduce the floor's geology on the instanced ridge. Three 7-bit
// fields fit exactly in the single float normally used for tint.
function fields(rock:number,heat:number,island:number) {
  return Math.round(127*rock)+128*Math.round(127*heat)+16384*Math.round(63.5*(1+island))
}

// Patch indices wrap into the containing full resolution bed tile.
// The drawing buffer already holds all four corners of each site.
export function panel(vertices:Float32Array,i:number,j:number) {
  const x=i*extent,z=j*extent
  const u=x-TILE*Math.floor(x/TILE),w=z-TILE*Math.floor(z/TILE)
  const offset=(u+w*columns)/STEP
  let low=Infinity,high=-Infinity
  for(let b=0;b<=side;b++) for(let a=0;a<=side;a++) {
    const y=vertices[(offset+a+b*columns)*STRIDE+1]
    if(y<low) low=y
    if(y>high) high=y
  }
  return {vertices,u,w,x,z,offset,low,high}
}

export type Panel=ReturnType<typeof panel>

// Start with a primary concretion, then smaller companions, then chips.
// Each reduction is a prefix of the same sequence in each cell.
export function pavement(seed:number,base:Panel,lod:number,excluded?:(p:Vec)=>boolean) {
  const stones:Instance[]=[]
  for(let b=0;b<side;b++) for(let a=0;a<side;a++) {
    const k=(base.offset+a+b*columns)*STRIDE,v=base.vertices
    const depth=-v[k+1]
    if(depth<64) continue
    const x=base.x+STEP*a,z=base.z+STEP*b
    const patch=noise(seed+450,x,z,1.74)
    const rock=v[k+6],heat=v[k+7],island=v[k+10]
    const bank=smooth(.093,.98,.81*rock+.918*heat+.22*island+.31*patch)
    const strength=smooth(64,151,depth)*(.03+.97*bank)
    const rnd=random(cell(seed,x/STEP,z/STEP,941))
    if(rnd()>.09+1.625*strength) continue
    const load=strength*(.708+.461*noise(seed+451,x,z,.73)+.393*patch)
    const weight=rnd(),peers=1+Math.floor(weight*(2.+9*load))
    const count=lod===2?1:lod?peers:peers+Math.floor(weight*(6.+47*load))
    const centerX=.082+.336*rnd(),centerZ=.082+.336*rnd()
    const dir=rnd()*TAU,c=Math.cos(dir),s=Math.sin(dir)
    const straight=rnd(),tone=fields(rock,heat,island)
    const first=stones.length
    for(let h=0;h<count;h++) {
      const angle=rnd()*TAU,edge=h?.365*rnd()**.754:0
      const dx=edge*Math.cos(angle),dz=edge*.625*Math.sin(angle)
      const u=centerX+dx*c-dz*s,w=centerZ+dx*s+dz*c
      const r=rnd(),radius=h===0?.069+.18*r:h<peers?.059+.089*r:.014+.051*r*r
      const size=radius*(.447+.577*bank)
      const cut=rnd(),phase=rnd()*TAU
      if(u<.22*size || u>STEP-.22*size || w<.22*size || w>STEP-.22*size) continue
      if(blocked(stones,first,x+u,z+w,size)) continue
      const {y,pitch,yaw}=seat(base,base.u+a*STEP+u,base.w+b*STEP+w,TILE)
      if(pitch>.652) continue
      const p=vec(x+u,y,z+w)
      if(excluded?.(p)) continue
      const model=cut<.119+.447*heat+.193*straight?'spall':cut<.82?'fused':'clinker'
      stones.push({model,p,size,yaw,pitch,phase,tone,castShadow:size>.093})
    }
  }
  return stones
}

function blocked(items:Instance[],first:number,x:number,z:number,size:number) {
  for(let n=first;n<items.length;n++) {
    const t=items[n]
    if((x-t.p.x)**2+(z-t.p.z)**2<(.32*(size+t.size))**2) return true
  }
  return false
}
