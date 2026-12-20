import { frondRange } from '../geometry/frond-range.ts'
import { branchingWake, frondProfile, shootRadius, solitaryWake } from '../geometry/wake.ts'
import { clamp, dist2, mix, offset, smooth, sub, type Vec } from '../core/math.ts'
import type { Renderer } from '../render/renderer.ts'
import type { Plant } from './garden.ts'
import { habitat, type Bed, type Habitat } from './ocean.ts'

function range(p:Vec) { return Math.hypot(p.x-41,p.z+77) }

// A water mass extends across local ledges. A smooth 24 m lattice
// keeps the colour of the column from tracing each seam in the rock.
function outerWater(seed:number,p:Vec,bed:Bed) {
  const step=24
  const x=Math.floor(p.x/step)*step,z=Math.floor(p.z/step)*step
  const value=(a:number,b:number)=>{
    const y=bed(a,b)
    const h=habitat(seed,a,b,y)
    return smooth(.207,.94,h.forest)*(1-h.cold)*(1-h.stress)
  }
  const u=smooth(0,step,p.x-x),v=smooth(0,step,p.z-z)
  return mix(mix(value(x,z),value(x+step,z),u),mix(value(x,z+step),value(x+step,z+step),u),v)
}

// Forest color follows the productive water column. Switching from the
// bottom to the sunlit canopy must not switch the water type at eye level.
export function waterColumn(seed:number,p:Vec,bed:Bed) {
  const distance=range(p)
  const w=smooth(38,79,distance)
  const outer=w?outerWater(seed,p,bed)*w:0
  const fade=1-smooth(21,54,distance)
  if(!fade) return outer
  const y=bed(p.x,p.z)
  const shelf=habitat(seed,p.x,p.z,y)
  const layer=smooth(5,17,-y)*(1-smooth(56,106,-y))
  const plume=layer*smooth(.051,.514,shelf.food)*(1-shelf.stress)*(1-shelf.cold)
  return Math.max(fade*(.59*plume+.41*smooth(.037,.796,shelf.forest)),outer)
}

// A sheltered patch of the nursery shelf carries dense mature stands.
export function inStand(p:Vec) { return range(p)<39 }

export function forestPlant(a:Plant):a is Plant & {model:'kelp'|'canopy'} {
  return a.model==='kelp' || a.model==='canopy'
}

// A solitary stipe carries its entire crown at the surface. Aim
// detail at that float and its trailing blades. A diver passing a few
// centimetres from the lower stalk still needs a round cross-section.
function bull(r:Renderer,a:Plant,base:Vec,scale:number,projection:number,limit:number) {
  const heading=Math.cos(a.yaw),cross=-Math.sin(a.yaw)
  const head=offset(base,heading*.086*scale,.966*scale,cross*.086*scale)
  const tip=Math.hypot(head.x,head.y,head.z)
  const h=clamp(-base.y/scale)
  const dx=scale*(.068*h*h+.026*h*Math.sin(7.2*h)+.004*h*Math.sin(17.31*h))
  const strand=Math.hypot(base.x+heading*dx,base.y+scale*h,base.z+cross*dx)
  const pixels=projection*scale/Math.max(.23,tip-.11*scale)
  const width=.0012*projection*scale/Math.max(.15,strand)
  const tier=pixels>3120 || width>19?0:pixels>884 || width>3.18?1:2
  return r.assets.plant(300+Math.max(limit,tier),base,a.yaw,scale,[a.tone,.942*a.tone,.73+.137*Math.sin(a.phase)],true,a,1)
}

// Recruitment keeps each seed's original foothold and random stream.
// Fewer uprights and less supporting growth on dark or stressed shelves.
export function vigour(a:Plant,h:Habitat) {
  const light=1-smooth(18,56,-a.p.y)
  const maturity=.416+.303*h.rock+.139*Math.sin(a.phase*1.349)+.147*h.food
  const strength=(.09+light*maturity)*(1-h.stress)
  return 1-smooth(39,74,range(a.p))*(1-clamp(strength,.03,.918))
}

export function anchorSize(a:Plant) {
  return .307+.019*a.size+(.205+.01*a.size)*(a.vigour??1)
}

export function frondLength(a:Plant,growth=1.) {
  const age=1.35+.51*a.tone+.25*Math.sin(a.phase)+.746*smooth(7.5,14.5,a.size)
  const stature=1.02+(age-1.02)*(a.vigour??1)
  return Math.min(-a.p.y-.492-.243*anchorSize(a),growth*stature*a.size,a.heightLimit??Infinity)
}

// A surface runner is only viable on an established shoot within
// reach of the surface even at its seasonal low. Count it once
// independently of quality, current position and animation time.
function surfaceRunners(a:Plant,root:Vec) {
  const depth=-root.y-frondLength(a,.915)
  const ripe=smooth(9,15,a.size)*(1-smooth(.35,2.4,depth))
  return Math.round(ripe*(3.47+1.84*Math.sin(a.phase*3.02)))
}

// Partition the upright extent and the forward sweep of the floating
// variety. Each sphere encloses the packed vertices through the complete
// current and blade bend. Keep nearby visitor displacement conservative.
export function frondVisible(r:Renderer,p:Vec,h:number,yaw:number,family:70|80|90|300,shadow=false) {
  const c=Math.cos(yaw),s=Math.sin(yaw)
  const near=Math.sqrt((family===300?solitaryWake:branchingWake).radius2)
  for(const [x,y,z,radius] of frondProfile[family]) {
    const center=offset(p,h*(c*x+s*z),y*h,h*(c*z-s*x))
    if(shadow?r.casts(center,radius*h):
      r.visible(center,radius*h) || dist2(center,r.eye)<(radius*h+near)**2) return true
  }
  return false
}

// A canopy behind the eye can cut the sunlight at the feet. Send a
// low tier silhouette into the light without a visible instance or an
// observation in that direction.
function exposed(r:Renderer,origin:Vec,base:Vec,h:number,yaw:number,family:70|80|90|300) {
  if(frondVisible(r,origin,h,yaw,family)) return true
  if(r.shaded && frondVisible(r,origin,h,yaw,family,true))
    r.assets.instance(family+2,base,yaw,h,[1,1,1],'flow',0,true)
  return false
}

// Lower-density presets simplify the middle and far forest. Preserve
// the silhouette and measure proximity to the whole occupied column.
// A near blade must not disappear as the observer follows it upwards.
function canopyLevel(p:Vec,eye:Vec,height:number) {
  const y=clamp(eye.y-p.y,0,height)
  const dx=Math.max(0,Math.hypot(p.x-eye.x,p.z-eye.z)-.24*y)
  const d=Math.hypot(dx,p.y+y-eye.y)
  return d<6?0:d<12?1:2
}

export function fronds(r:Renderer,a:Plant,fade:number,growth:number,sparse=false) {
  if(!forestPlant(a)) return false
  if(fade<=0) return true
  const foot=offset(a.p,0,.31,0)
  const radius=anchorSize(a)
  const root=offset(foot,0,.243*radius,0)
  const height=frondLength(a,growth)
  const base=sub(root,r.eye)
  const limit=sparse?canopyLevel(root,r.eye,height):0
  const reach=height*.39
  const mid=offset(root,0,.5*height,0)
  const wake=a.model==='kelp'?solitaryWake:branchingWake
  const envelope=height*shootRadius+Math.sqrt(wake.radius2)
  if(!r.visible(mid,envelope) && !(r.shaded && r.casts(mid,envelope))) return true
  const projection=r.canvas.height/(2*r.sy)
  // Start a little before a blade or root needs its next tier, so the
  // incoming mesh can resolve while both levels share the same pose.
  const image=projection*radius/Math.sqrt(Math.max(.01,dist2(r.eye,foot)))
  // The motionless holdfast has different shaders to its moving crown.
  // Prepare them within half a viewing distance of the first level.
  if(image>12 && !r.assets.pending) r.assets.anticipate?.(60)
  if(image>18 && r.visible(foot,radius)) {
    const lod=image>161?0:image>54?1:2
    r.assets.plant(60+Math.max(limit,lod),sub(foot,r.eye),a.yaw,radius,[a.tone,.95,1.04],false,a)
  } else if(image>18 && r.shaded && r.casts(foot,radius)) {
    r.assets.instance(62,sub(foot,r.eye),a.yaw,radius,[1,1,1],'tissue',0,true)
  }
  if(a.model==='kelp') {
    if(!exposed(r,root,base,height*fade,a.yaw,300)) return true
    return bull(r,a,base,height*fade,projection,limit)
  }
  const count=1+Math.round((a.size>12?4:a.size>7?3:2)*(a.vigour??1))
  const runners=surfaceRunners(a,root)
  let submitted=false,requested=false
  for(let i=0;i<count+runners;i++) {
    const runner=i>=count
    const yaw=a.yaw+i*2.399963+(runner?.461*Math.sin(a.phase*8.11+i*1.259):0)
    const maturity=.5+.5*Math.sin(a.phase+3.41*i)
    const spread=.206*smooth(8,16,a.size)*smooth(.24,.96,maturity)
    const length=i===0?1:Math.min(1,.678+.307*maturity+spread)
    const scale=height*(runner?.987+.013*maturity:length)
    const family=runner?90:i%2===0?70:80
    const distance=frondRange(base,scale,yaw,family)
    if(distance>reach+56 || !exposed(r,root,base,scale*fade,yaw,family)) continue
    // LOD is based on the width of a blade viewed from the nearest
    // point in the column, even when the holdfast lies far below.
    const pixels=projection*.0098*scale/Math.max(.23,distance)
    const level=pixels>43 ? 0 : pixels>13.5 ? 1 : 2
    const warmth=Math.sin(a.phase+i*4.1)
    const tint=[a.tone*(1.07+.16*warmth),1.06*a.tone,.77+.23*warmth]
    requested=true
    const ready=r.assets.plant(family+Math.max(level,distance<6?0:limit),base,yaw,scale*fade,tint,true,a,i+1)
    submitted||=ready
  }
  return submitted || !requested
}
