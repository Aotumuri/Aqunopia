import { TAU, tint, type Color } from '../core/math.ts'
import { random } from '../core/random.ts'
import { Mat, Mesh } from './mesh.ts'
import { polar } from './shapes.ts'
import { clast, shard } from './breccia.ts'

// A buried reef edge. Dissolution eats through two older beds at
// different rates. New broken surfaces are lighter than the overhang.
const beds=[
  [-.376,.07],[-.218,.394],[-.093,.474],[-.043,.414],
  [-.007,.386],[.036,.483],[.054,.457],[.077,.356],[.091,.201],[.087,.002],
]
const tiers=[beds,[0,2,4,5,7,9].map(i=>beds[i]),[0,2,5,9].map(i=>beds[i])]

export function pavement(lod:number,seed:number) {
  const mesh=new Mesh(),rng=random(seed),rows=tiers[lod]
  const dip=(rng()-.5)*.108,phase=TAU*rng(),aspect=.635+.182*rng()
  const tone:Color=seed%2?[.659,.486,.432]:[.585,.491,.352]
  mesh.patch([24,13,7][lod],rows.length-1,(u,v)=>{
    const a=u*TAU
    const [h,r]=rows[Math.round(v*(rows.length-1))]
    const joint=Math.cos(2*a+phase+.3*Math.sin(5*a)+1.34*h)
    const cut=.343*Math.exp(-11*joint*joint)
    const lobe=.215*Math.sin(3*a+phase+.771*h)+.098*Math.sin(7*a+2.87*h)
    const rough=.057*Math.cos(13*a+4.51*h+seed)
    const p=polar(a,r*(.993+lobe+rough-cut))
    p.x*=aspect
    p.y=h+dip*p.z+r*(rough+.04*Math.sin(3*a+phase)+.047*Math.cos(2*a))
    return p
  },(u,v)=>tint(tone,(.798+.327*v+.211*Math.sin(3*TAU*u+phase))*(v>.41 && v<.74?1.37:.9)),
    Mat.carbonate,{wrap:true,light:(_u,v)=>.364+.657*v})
  for(let i=0;i<[7,2,0][lod];i++) {
    const a=i*2.4+rng()+phase
    const width=.039+.064*rng()
    const p=polar(a,.053+.163*rng(),.069)
    p.x*=aspect
    clast(mesh,p,width,a,seed+i,lod+1,tint(tone,1.37))
    if(i===0 && seed%2===1) shard(mesh,p,a+.51,.023,.147,.312,1,seed)
  }
  return mesh.finish()
}
