import { dist2, offset, smooth, sub, TAU, vec, type Vec } from '../core/math.ts'
import { random } from '../core/random.ts'
import type { Renderer } from '../render/renderer.ts'
import type { Plant, PlantFilter } from './garden.ts'
import type { Bed } from './ocean.ts'
import { beam, type Solid } from './solids.ts'

interface Seat {
  p:Vec
  yaw:number
  pitch:number
  size:number
  tone:number
  warmth:number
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

export function ledgePatch(a:Plant,bed:Bed,solids:Solid[],excluded?:PlantFilter) {
  const rand=random(a.phase*1e8)
  const out:Seat[]=[]
  const count=6+Math.floor(rand()*9)
  const reach=1.684+rand()*1.417
  for(let i=0;i<count;i++) {
    const angle=a.yaw+i*2.399963+rand()*.89
    const d=i===0?0:.441+reach*(i+rand())/count
    const size=i===0?1.17+rand()*.64:.493+rand()**1.51*1.124
    const x=a.p.x+d*Math.cos(angle),z=a.p.z+d*Math.sin(angle)
    const stem=seat(x,z,size,bed,rand()*TAU,i===0?.078:rand()*.079-.012)
    const tone=.69+rand()*.52,warmth=rand()
    if(stem.p.y>-.5-size || excluded?.(stem.p)) continue
    out.push({...stem,tone,warmth})
    if(size<.903) continue
    const dx=.271*size*Math.cos(stem.yaw),dz=-.271*size*Math.sin(stem.yaw)
    solids.push(beam(offset(stem.p,dx,0,dz),offset(stem.p,-dx,0,-dz),.159*size))
  }
  return out
}

export function outgrowth(r:Renderer,patch:Seat[],sparse:boolean) {
  const scale=r.canvas.height/(2*r.sy)
  for(const {p,size,yaw,pitch,tone,warmth} of patch) {
    const d2=dist2(p,r.eye)
    if(d2>32*32 || !r.visible(p,.729*size)) continue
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
  }
}
