import { clamp, cross, dist2, dot, lerp, madd, scale, smooth, sub, TAU, unit, UP, vec, type Color, type Vec } from '../core/math.ts'
import { random } from '../core/random.ts'
import type { Renderer } from '../render/renderer.ts'
import { hidden, type Screens } from './umbra.ts'
import { outcrop } from './colonies.ts'
import { faceAt, outermost, stoneSeeds, type Support } from './limestone.ts'
import type { Plant } from './garden.ts'
import type { Bed } from './ocean.ts'

export interface Bush {
  p:Vec
  center:Vec
  yaw:number
  pitch:number
  size:number
  color:Color
  support:Support
  open?:boolean
}

function rotate(p:Vec,c:number,s:number) {
  return vec(c*p.x+s*p.z,p.y,c*p.z-s*p.x)
}

// Sample along the prospective growth direction at six points around
// the crown. An overhang can block only one side of an otherwise valid
// anchor. Broad trunks tolerate a shallow lip, not a severed branch.
function room(seed:number,p:Vec,d:Vec,size:number) {
  const right=unit(cross(d,Math.abs(d.y)>.91?vec(1,0,0):UP))
  const up=cross(right,d)
  for(let j=0;j<6;j++) {
    const a=j*TAU/6
    const at=madd(madd(p,right,Math.cos(a)*size*.119),up,Math.sin(a)*size*.119)
    if(outermost(seed,at,d,.216*size,true)>.088*size) return false
  }
  return true
}

// Small colonies compete for exposed positions within an outcrop. Young
// clusters lean toward the light but maintain a broad contact at the foot.
export function footholds(rock:Plant,bed:Bed) {
  const list:Bush[]=[]
  const family=outcrop(rock.p,rock.phase)
  if(family==='limestone' || rock.p.y< -36 || rock.size<.63) return list
  const seed=stoneSeeds[family]
  const support={seed,p:rock.p,yaw:rock.yaw,size:rock.size}
  const rng=random(4482+rock.phase*1e8)
  const c=Math.cos(rock.yaw),s=Math.sin(rock.yaw)
  const count=Math.ceil(rock.size*17)
  for(let i=0;i<count;i++){
    const band=rng(),ledge=.475+rng()*.318
    const shade=rng(),age=rng()
    const pink=shade>.827,ochre=shade<.343
    const n=3+Math.floor(rng()*6)
    for(let j=0;j<n;j++) {
      const reach=j**.61*.031/rock.size
      const a=rng()*TAU
      const {p,n:normal}=faceAt(seed,band+Math.cos(a)*reach,ledge+2*Math.sin(a)*reach,true)
      const size=(.451+.538*age+.493*rng())*(j?.942:1.02)
      const lift=rng()*.36+.318,tone=.76+.519*rng()
      if(dot(p,normal)<.348 || normal.y<-.213) continue
      const direction=unit(lerp(lerp(normal,unit(p),.384),UP,lift*.74))
      const axis=rotate(direction,c,s)
      const dist=outermost(seed,p,direction,.318*size/rock.size,true)
      const skin=madd(p,direction,dist)
      const foot=madd(rock.p,rotate(skin,c,s),rock.size)
      const base=madd(foot,axis,-.061*size)
      const center=madd(base,axis,.096*size)
      if(center.y+.22*size>-.53 || center.y<bed(center.x,center.z)+.107*size) continue
      if(list.some(b=>dist2(center,b.center)<(.137*(size+b.size))**2)) continue
      if(!room(seed,skin,direction,size/rock.size)) continue
      const color:Color=pink?[1.117*tone,.838*tone,1.554*tone]:
        ochre?[.872*tone,1.213*tone,.722*tone]:[1.076*tone,.831*tone,.712*tone]
      // Young growth and sheltered crossings between older branches
      // leave more water between the secondary fans.
      const open=age+.167*normal.y+.126*Math.sin(band*TAU)<.46
      list.push({p:base,center,size,color,support,open,yaw:Math.atan2(axis.x,axis.z),pitch:Math.acos(clamp(axis.y,-1,1))})
    }
  }
  return refit(list,c,s,bed)
}

// Refit each accepted colony on the visible stone. Start with the same
// crown and inclination, then look for a seat across the newly exposed
// ledge. Never feed a rejected mount back into the settlement sequence.
function refit(list:Bush[],c:number,s:number,bed:Bed,retry=true):Bush[] {
  const placed:Bush[]=[]
  for(let j=0;j<list.length;j++) {
    const original=list[j]
    const {center,pitch,yaw,size,support}=original
    const {p,seed,size:width}=support
    const normal=vec(Math.sin(pitch)*Math.sin(yaw),Math.cos(pitch),Math.sin(pitch)*Math.cos(yaw))
    const local=scale(rotate(sub(center,p),c,-s),1/width)
    const radial=unit(local)
    const right=unit(cross(radial,UP)),side=cross(right,radial)
    const axis=rotate(normal,c,-s)
    const ratio=size/width
    for(let i=0;i<64;i++) {
      const d=(.031*Math.sqrt(i)+.009*i)*ratio
      const target=madd(madd(local,right,d*Math.cos(2.39996323*i)),side,d*Math.sin(2.39996323*i))
      const stem=trySeat(target,axis,seed,ratio,i===0)
      if(!stem) continue
      const root=madd(p,rotate(stem,c,s),width)
      const head=madd(root,normal,.096*size)
      if(head.y+.22*size>-.53 || head.y<bed(head.x,head.z)+.107*size) continue
      if(placed.some(b=>dist2(head,b.center)<(.137*(size+b.size))**2)) continue
      placed.push({...original,center:head,p:root})
      break
    }
    if(retry && placed.length===j) {
      // A neighbour has claimed the last suitable seat. Give the
      // constrained stalk first choice once, then restore survey order.
      const reordered=[original,...list.slice(0,j),...list.slice(j+1)]
      const again=refit(reordered,c,s,bed,false)
      if(again.length===list.length) {
        const first=again.shift()!
        again.splice(j,0,first)
        return again
      }
      retry=false
    }
  }
  return placed
}

function trySeat(target:Vec,axis:Vec,seed:number,size:number,preserve:boolean) {
  const from=madd(target,axis,-.096*size)
  const reach=.303*size+.066
  const hit=outermost(seed,from,axis,reach)
  let base
  if(hit>0) {
    if(preserve && hit>=.024*size && hit<=.082*size) return from
    base=madd(from,axis,hit-.061*size)
    // The last hit already establishes contact. Only test again if
    // moving the stem exposes an unexamined part of the growth axis.
    if(hit+(.29-.061)*size<=reach) return base
  } else {
    // The original line misses. Approach from inside the rock.
    const radial=unit(target)
    const low=scale(radial,.56)
    const distance=outermost(seed,low,radial,.883)
    if(!distance) return
    base=madd(madd(low,radial,distance),axis,-.061*size)
  }
  const exit=outermost(seed,base,axis,.29*size)
  if(exit>=.023*size && exit<=.082*size) return base
}

export function bushes(r:Renderer,list:Bush[],fade:number,cones:Screens,seen:Bush[]) {
  const focal=r.canvas.height/(2*r.sy)
  for(const b of list) {
    const extent=.219*b.size
    if(!r.visible(b.center,extent)) continue
    const d2=dist2(r.eye,b.center)
    const width=2*extent*focal/Math.sqrt(Math.max(.01,d2))
    if(width<7) continue
    const scale=fade*b.size*smooth(7,15,width)
    const blocked=hidden(cones,b.center,extent)
    if(blocked && !r.casts(b.center,extent)) continue
    const base=b.open?4120:220
    const offset=sub(b.p,r.eye)
    if(blocked) {
      r.assets.instance(base+2,offset,b.yaw,scale,b.color,'budding',b.pitch,true)
      continue
    }
    // Let the coarse silhouette meet the full branch over an interval
    // of projected diameter. Both skins keep the same inclined axis.
    const near=width>190
    const amount=near?smooth(190,232,width):smooth(77,99,width)
    const id=base+(near?0:1)+(amount===0?1:0)
    const drawn=r.assets.budding(id,amount===1?0:amount,offset,b.yaw,scale,b.color,false,b.pitch)
    if(drawn && d2<144) seen.push(b)
  }
}
