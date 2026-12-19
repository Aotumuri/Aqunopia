import { mix, smooth, type Vec } from '../core/math.ts'
import { table as shoots } from '../geometry/shoots.ts'
import type { Bed } from './ocean.ts'
import type { Plant, PlantFilter } from './garden.ts'

interface Bearing {yaw:number,pitch:number,exposed?:boolean}

// A table has two ways of turning towards open water. Keep the closer
// bearing to retain some variation in the fan of terminal branches.
function toward(yaw:number,dx:number,dz:number) {
  const along=Math.sin(yaw)*dx+Math.cos(yaw)*dz
  const side=Math.cos(yaw)*dx-Math.sin(yaw)*dz
  const sign=along<0?-1:1
  return {sign,turn:Math.atan2(sign*side,Math.abs(along))}
}

function downhill(source:Plant,bed:Bed,{x,z}:Vec):Bearing {
  const {yaw,pitch,size}=source,d=.336*size
  const a=bed(x-d,z)-bed(x+d,z),b=bed(x,z-d)-bed(x,z+d)
  const incline=Math.atan(Math.hypot(a,b)/(2*d))
  const weight=smooth(.25,.77,incline)
  if(!weight) return source
  // Even on near-vertical walls the shoots retain a bias towards light.
  const fraction=mix(.535,.631,smooth(.93,1.29,incline))
  const {sign,turn}=toward(yaw,a,b)
  return {yaw:yaw+.85*turn*weight,pitch:mix(pitch,sign*incline*fraction,weight)}
}

// A rough stone can reach into the crown from one side without
// touching its foot. The small colony already has 56
// representative shoot tips from the full skeleton, in centimetres.
// Include a margin for the unsampled tissue and its changing size.
function penetration(surface:Bed,{x,y,z}:Vec,size:number,{yaw,pitch}:Bearing) {
  const c=Math.cos(yaw),s=Math.sin(yaw),a=Math.cos(pitch),b=Math.sin(pitch)
  let loss=0
  for(let i=0;i<shoots.length;i+=7) {
    const u=shoots[i+3]*.01,height=shoots[i+4]*.01,v=shoots[i+5]*.01
    const dz=v*a+height*b
    const h=surface(x+size*(c*u+s*dz),z+size*(c*dz-s*u))
    const buried=(h-y)/size-height*a+v*b
    loss+=Math.min(.37,Math.max(0,buried+.05))
  }
  return loss
}

function overlap(surface:Bed,root:Vec,source:Plant,pose:Bearing) {
  const {size}=source
  const loss=penetration(surface,root,size,pose)
  if(source.fixed) return loss
  return Math.max(loss,penetration(surface,root,size*.915,pose),penetration(surface,root,size*1.085,pose))
}

export function tableBearing(source:Plant,root:Vec,bed:Bed,onBed:boolean,surface?:Bed,wall=false):Bearing {
  const base=onBed?downhill(source,bed,root):{yaw:source.yaw,pitch:0}
  if(!surface) return base
  const {size,yaw}=source,{x,y,z}=root
  let dx=0,dz=0,high=0,overhang=false
  // On nearly vertical walls include the extreme tips in the
  // estimate. A distant lip on a low reef should not steer its centre.
  const radii=wall?[.267,.417,.518]:[.267,.417]
  for(let j=0;j<16;j++) {
    const u=Math.sin(j*Math.PI/8),v=Math.cos(j*Math.PI/8)
    let top=0
    for(const r of radii) {
      const px=x+u*size*r,pz=z+v*size*r
      const h=surface(px,pz),rise=(h-y)/size
      if(rise>-.246 && h>bed(px,pz)) overhang=true
      top=Math.max(top,Math.min(.65,rise))
    }
    const force=Math.max(0,top-.055)
    dx-=force*u
    dz-=force*v
    high=Math.max(high,top)
  }
  if(!overhang || high<=.077 || Math.hypot(dx,dz)<.06) return base
  let loss=overlap(surface,root,source,base),best=base
  if(!loss) return best
  const {sign,turn}=toward(yaw,dx,dz)
  const normal=yaw+.94*turn
  const pitch=sign*Math.min(.945,Math.atan((high-.077)/.428))
  for(const angle of [normal,normal-.2,normal+.2,normal-.4,normal+.4]) {
    const candidate={yaw:angle,pitch}
    const score=overlap(surface,root,source,candidate)
    if(score<loss) {
      loss=score
      best=candidate
    }
    if(!loss) break
  }
  // If both sides crowd the tips, let the buried stem emerge at
  // the crest of the same foot. The heel grows below its origin.
  return loss>0 ? {...best,exposed:true} : best
}

// At a deep step the back of the stone and the rising bed can
// enclose a colony from opposite sides. Try a shallower growth angle
// before moving the heel a few centimetres along the same footprint.
export function edgeGrip(source:Plant,root:Vec,pad:number,pose:Bearing,surface:Bed,exclude?:PlantFilter) {
  let best=pose
  let loss=overlap(surface,root,source,best)
  if(!loss) return {pose:best,root}
  for(const scale of [.74,1.19,.5]) {
    const pitch=Math.sign(pose.pitch)*Math.min(1.074,Math.abs(pose.pitch)*scale)
    for(const turn of [0,-.221,.221,-.44,.44]) {
      const candidate={yaw:pose.yaw+turn,pitch}
      const cost=overlap(surface,root,source,candidate)
      if(cost<loss) {
        best=candidate
        loss=cost
      }
      if(!loss) return {pose:best,root}
    }
  }
  const radius=Math.min(.164*pad,.156)
  const ceiling=Math.min(-.52-1.11*source.size,root.y+.415*source.size)
  let point=root
  for(let i=0;i<12;i++) {
    const a=i*Math.PI/6
    const x=root.x+radius*Math.sin(a),z=root.z+radius*Math.cos(a)
    const y=surface(x,z)+.139*pad
    if(y<root.y || y>ceiling) continue
    const p={x,y,z}
    if(exclude?.(p)) continue
    for(const angle of [0,-.23,.23]) {
      const variation={yaw:pose.yaw+angle,pitch:pose.pitch}
      const cost=overlap(surface,p,source,variation)
      if(cost<loss) {
        point=p
        best=variation
        loss=cost
      }
      if(!loss) break
    }
    if(!loss) break
  }
  return {pose:best,root:point,crowded:loss>0}
}
