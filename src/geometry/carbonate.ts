import { TAU, tint, type Color } from '../core/math.ts'
import { noise, random } from '../core/random.ts'
import { Mat, Mesh } from './mesh.ts'
import { clast, shard } from './breccia.ts'
import { polar } from './shapes.ts'

const core=[[-.537,.004],[-.413,.211],[-.227,.324],[-.124,.341],[-.076,.373],
  [-.018,.325],[.008,.281],[.017,.193],[.034,.12],[.044,.004]]
const tones:Color[]=[[.894,.833,.698],[.891,.702,.653],[.809,.768,.654]]

// The underside reaches into the slope, below the thin shelf the animal
// encrusts. Crossing joints erode the rim more than the central axis.
function base(mesh:Mesh,lod:number,seed:number,color:Color) {
  const rows=lod===2?[0,2,4,7,9]:lod?[0,1,2,4,5,7,9]:core.map((_,i)=>i)
  mesh.patch([39,17,8][lod],rows.length-1,(u,v)=>{
    const [h,r]=core[rows[Math.round(v*(rows.length-1))]]
    const a=u*TAU, x=Math.cos(a)*r, z=Math.sin(a)*r
    const block=noise(seed,x+h*.24,z-h*.411,.216)
    const fines=noise(seed+3,x+h*.61,z+h*.176,.083)
    const joint=Math.sin(4*a+h*5+seed+block*.86)
    const cut=.216*Math.exp(-6*joint*joint)
    const rr=r*(1.+.245*block+.113*fines-cut+.114*Math.cos(3*a+seed))
    const y=h+r*(.131*block+.063*fines+.041*Math.sin(a*7+seed))
    return polar(a,rr,y)
  },color,Mat.carbonate,{wrap:true,light:(_u,v)=>.32+.72*v})
}

export function carbonate(lod:number,seed:number) {
  const mesh=new Mesh(),rng=random(seed+19)
  base(mesh,lod,seed,tones[seed%3])
  if(lod===2) return mesh.finish()
  for(let j=0;j<15;j++) {
    const a=j*2.4+rng()*.94
    const size=.034+.064*rng()
    const p=polar(a,.166+.122*rng(),-.036+rng()*.06)
    const tone=tint(tones[j%3],.685+.47*rng())
    const h=.083+.094*rng()
    if(lod && j>3) break
    clast(mesh,p,size,a,seed+j,lod,tone)
    if((seed+j)%4===1) shard(mesh,p,a+.9,size*.262,h,.247+.477*rng(),lod,seed+j)
  }
  return mesh.finish()
}
