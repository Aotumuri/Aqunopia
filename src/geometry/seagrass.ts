import { add, madd, PI, smooth, TAU, tint, type Color, type Vec } from '../core/math.ts'
import { random } from '../core/random.ts'
import { Mat, Mesh } from './mesh.ts'
import { blend } from './scales.ts'
import { polar } from './shapes.ts'

interface Strap {
  root:Vec
  azimuth:number
  length:number
  width:number
  incline:number
  turn:number
  roll:number
  age:number
  salt:number
  color:Color
}

// A tape follows an arc parametrized by length, with a shallow crosswise
// fold. Rotate the width vector in the normal plane as each blade turns.
function section(a:Strap,u:number,v:number) {
  const {root,azimuth,length,width,incline,turn,roll}=a
  const angle=incline+v*turn
  const r=(Math.cos(incline)-Math.cos(angle))*length/turn
  const y=(Math.sin(angle)-Math.sin(incline))*length/turn
  const center=add(root,polar(azimuth,r,y))
  // Sink the flat sheath into the downhill side of the sand. Keep the
  // first exposed ring and all sampling levels on the same growth axis.
  if(v===0) center.y=-.941
  const front=polar(azimuth,Math.cos(angle),-Math.sin(angle))
  const side=polar(azimuth+PI*.5,1)
  const twist=roll*(.16+v*v*.84)+.316*Math.sin(6.8*v+a.salt)
  const c=Math.cos(twist),s=Math.sin(twist)
  const edge=u*2-1
  const radius=width*(.78+.22*smooth(0,.29,v))*(1.-.092*v)
  const bite=a.age*smooth(.58,.83,v)*Math.max(0.,Math.sin(a.salt+v*64))**7
  const tip=1.-.77*smooth(.974,1,v)
  const w=edge*radius*tip*(1.-.36*bite)
  const cup=radius*(.41-.19*v)*edge*edge*tip
  return madd(madd(center,side,c*w-s*cup),front,s*w+c*cup)
}

function shade(a:Strap,u:number,v:number) {
  const sheath=blend([.491,.363,.221],[.736,.677,.373],v*4.)
  const growing=blend(sheath,a.color,smooth(.091,.289,v))
  const old=smooth(.53,.97,a.age)*smooth(.38,1,v)
  const edge=1.-.166*Math.abs(u*2-1)**4
  return tint(blend(growing,[.564,.329,.117],old),edge)
}

function strap(mesh:Mesh,lod:number,a:Strap) {
  const nv=[23,10,5][lod]
  const nu=[2,1,1][lod]
  // One exact 20-bit label contains both coordinates of the pivot.
  const pivot=Math.round((a.root.x+.5)*1024)+1024*Math.round((a.root.z+.5)*1024)
  // Keep enough area in the unresolved rows to stand in for omitted blades.
  const profile={...a,width:a.width*[1,1.216,2.11][lod]}
  mesh.patch(nu,nv,(u,h)=>section(profile,u,Math.sin(h*PI*.5)),
    (u,h)=>shade(a,u,Math.sin(h*PI*.5)),Mat.grass,{
      bend:()=>a.salt,light:()=>pivot,
    })
}

export function seagrass(lod:number,tape:boolean) {
  const mesh=new Mesh(),rng=random(tape?521:399)
  const shoots=tape?8:13
  for(let i=0;i<shoots;i++){
    const root=polar(2.39996*i+rng()*.84,.253*Math.sqrt((i+.15)/shoots),-.129)
    const family=TAU*rng()
    const height=(tape?.79:.67)+.42*rng()
    const leaves=4+Math.floor(rng()*3)
    const hue=blend([.27,.469,.109],tape?[.568,.679,.166]:[.459,.604,.084],rng())
    for(let j=0;j<leaves;j++) {
      const age=(j+.8*rng())/leaves
      const azimuth=family+PI*(j%2)+.49*(rng()-.5)
      const width=(.0032+.0019*rng())*(tape?2.03:1.)
      const blade:Strap={
        root:add(root,polar(azimuth,width*(j+.3)*.73)),
        azimuth,age,width,salt:1+Math.floor(rng()*718),
        length:height*(.69+.58*rng())*(1.-.109*age),
        incline:.01+.089*age,turn:.124+age*(.416+.943*rng()),
        roll:(rng()-.5)*(1.32+age*2.9),color:tint(hue,.72+.56*rng()),
      }
      // The same meristems and older leaves persist across sampling levels.
      if(lod===1 && j===2 || lod===2 && (i%3===2 || j%3!==0)) continue
      strap(mesh,lod,blade)
    }
  }
  return mesh.finish()
}
