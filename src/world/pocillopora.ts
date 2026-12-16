import { clamp, cross, dist2, dot, lerp, madd, smooth, sub, TAU, unit, UP, vec, type Color, type Vec } from '../core/math.ts'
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
    if(outermost(seed,at,d,.216*size)>.088*size) return false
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
      const {p,n:normal}=faceAt(seed,band+Math.cos(a)*reach,ledge+2*Math.sin(a)*reach)
      const size=(.451+.538*age+.493*rng())*(j?.942:1.02)
      const lift=rng()*.36+.318,tone=.76+.519*rng()
      if(dot(p,normal)<.348 || normal.y<-.213) continue
      const direction=unit(lerp(lerp(normal,unit(p),.384),UP,lift*.74))
      const axis=rotate(direction,c,s)
      const dist=outermost(seed,p,direction,.318*size/rock.size)
      const skin=madd(p,direction,dist)
      const foot=madd(rock.p,rotate(skin,c,s),rock.size)
      const base=madd(foot,axis,-.061*size)
      const center=madd(base,axis,.096*size)
      if(center.y+.22*size>-.53 || center.y<bed(center.x,center.z)+.107*size) continue
      if(list.some(b=>dist2(center,b.center)<(.137*(size+b.size))**2)) continue
      if(!room(seed,skin,direction,size/rock.size)) continue
      const color:Color=pink?[1.117*tone,.838*tone,1.554*tone]:
        ochre?[.872*tone,1.213*tone,.722*tone]:[1.076*tone,.831*tone,.712*tone]
      list.push({p:base,center,size,color,support,yaw:Math.atan2(axis.x,axis.z),pitch:Math.acos(clamp(axis.y,-1,1))})
    }
  }
  return list
}

export function bushes(r:Renderer,list:Bush[],fade:number,cones:Screens,seen:Bush[]) {
  const focal=r.canvas.height/(2*r.sy)
  for(const b of list) {
    const extent=.219*b.size
    if(!r.visible(b.center,extent)) continue
    const d2=dist2(r.eye,b.center)
    const width=2*extent*focal/Math.sqrt(Math.max(.01,d2))
    if(width<7) continue
    const lod=width>209?0:width>88?1:2
    const scale=fade*b.size*smooth(7,15,width)
    const blocked=hidden(cones,b.center,extent)
    if(blocked && !r.casts(b.center,extent)) continue
    const drawn=r.assets.instance(220+lod,sub(b.p,r.eye),b.yaw,scale,b.color,'tissue',b.pitch,blocked)
    if(drawn && !blocked && d2<144) seen.push(b)
  }
}
