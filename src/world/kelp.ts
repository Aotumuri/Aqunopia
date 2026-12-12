import { clamp, dist2, offset, smooth, sub, type Vec } from '../core/math.ts'
import type { Renderer } from '../render/renderer.ts'
import type { Plant } from './garden.ts'
import { habitat, type Bed } from './ocean.ts'

function range(p:Vec) { return Math.hypot(p.x-41,p.z+77) }

// Forest color follows the productive water column. Switching from the
// bottom to the sunlit canopy must not switch the water type at eye level.
export function waterColumn(seed:number,p:Vec,bed:Bed) {
  const fade=1-smooth(21,54,range(p))
  if(!fade) return 0
  const shelf=habitat(seed,p.x,p.z,bed(p.x,p.z))
  return fade*smooth(.064,.55,shelf.forest)
}

// Prove the dense canopy on a contiguous illuminated shelf. Keep the same
// seed, establishment sites and survey subjects as the rest of the ocean.
export function forestPlant(a:Plant) {
  return (a.model==='kelp' || a.model==='canopy') && range(a.p)<39
}

export function anchorSize(a:Plant) {
  return .512+.029*a.size
}

export function frondLength(a:Plant,growth=1.) {
  const age=1.35+.51*a.tone+.25*Math.sin(a.phase)
  return Math.min(-a.p.y-.492-.243*anchorSize(a),growth*age*a.size)
}

export function fronds(r:Renderer,a:Plant,fade:number,growth:number) {
  if(!forestPlant(a)) return false
  const foot=offset(a.p,0,.31,0)
  const radius=anchorSize(a)
  const root=offset(foot,0,.243*radius,0)
  const height=frondLength(a,growth)
  const base=sub(root,r.eye)
  const reach=height*.39
  const mid=offset(root,0,.5*height,0)
  if(!r.visible(mid,height*.654)) return true
  const projection=r.canvas.height/(2*r.sy)
  const image=projection*radius/Math.sqrt(Math.max(.01,dist2(r.eye,foot)))
  if(image>18 && r.visible(foot,radius)) {
    const lod=image>175?0:image>59?1:2
    r.assets.plant(60+lod,sub(foot,r.eye),a.yaw,radius,[a.tone,.95,1.04])
  }
  const count=a.size>12?5:a.size>7?4:3
  let submitted=false,requested=false
  for(let i=0;i<count;i++) {
    const yaw=a.yaw+i*2.399963
    const scale=height*(i===0?1:.678+.307*(.5+.5*Math.sin(a.phase+3.41*i)))
    const center=offset(root,0,clamp(-base.y,0,scale),0)
    const distance=Math.sqrt(dist2(center,r.eye))
    if(distance>reach+56 || !r.visible(offset(root,0,scale*.5,0),scale*.609)) continue
    // LOD is based on the width of a blade viewed from the nearest
    // point in the column, even when the holdfast lies far below.
    const pixels=projection*.0098*scale/Math.max(.23,distance)
    const level=pixels>36 ? 0 : pixels>10 ? 1 : 2
    const family=(a.model==='canopy')===(i%2===0)?70:80
    const warmth=Math.sin(a.phase+i*4.1)
    const tint=[a.tone*(1.07+.16*warmth),1.06*a.tone,.77+.23*warmth]
    requested=true
    const visible=r.assets.plant(family+level,base,yaw,scale*fade,tint,true)
    submitted||=visible
  }
  return submitted || !requested
}
