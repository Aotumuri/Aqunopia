import { PI, smooth, TAU, vec, type Color } from '../core/math.ts'
import { Mat, Mesh } from './mesh.ts'
import { blend } from './scales.ts'
import { oval } from './shapes.ts'
import { profile } from './sections.ts'
import stations from './basslet.json' with {type:'json'}

const section=profile(stations)
const light=()=>10
const gold:Color=[.914,.507,.214], rose:Color=[.706,.318,.393]

// The whole cohort remains instanced below the skinning threshold.
// Use the same stations, lunate margin and head proportions as the rig.
export function basslet(lod:number,display=false) {
  const mesh=new Mesh()
  const base=display?rose:gold
  const fin=blend(base,[.149,.331,.429],.23)
  mesh.patch([20,11,7][lod],[31,16,10][lod],(u,v)=>{
    const [x,top,bottom,width,h]=section(v),c=Math.cos(TAU*u)
    const flare=smooth(-.178,-.241,x)
    return vec(x-.032*flare*(1-c*c),h+c*((c>0?top-h:h-bottom)+.001*flare*flare),width*Math.sin(TAU*u)*(1-.861*flare*flare))
  },(u,v)=>{
    const y=Math.cos(TAU*u)
    const flank=blend(base,[.962,.611,.223],.31*smooth(.82,.31,v))
    const belly=blend(flank,[.813,.693,.582],smooth(.12,-.946,y)*.91)
    const cheek=(1-smooth(.029,.164,Math.abs(y+.357-.81*(v-.76))))*smooth(.63,.75,v)
    return blend(blend(belly,[.579,.164,.158],smooth(.133,.991,y)*.862),[.731,.456,.607],cheek)
  },Mat.skin,{light,wrap:true})
  mesh.patch([18,10,6][lod],2,(u,v)=>{
    const q=2*u-1,tip=Math.abs(q)**(display?2.68:2.35)
    const span=.126+(display?.15:.119)*tip+.011*q
    return vec(-.222-v*span+.016*Math.sin(PI*v)*q*q,
      q*(.046+.108*v+(display?.057:.011)*v*v*tip)+.003+.011*q*v,0)
  },fin,Mat.fin,{light})
  for(const sign of [1,-1]) {
    const top=sign>0
    mesh.patch([15,8,4][lod],2,(u,v)=>{
      const x=top?.294-.438*u:.044-.19*u
      const y=section((x+.241)/.736)[top?1:2]
      const sweep=top?.016+.135*u:.012+.123*Math.sin(PI*(.01+.717*u))
      const rise=(top?.093:.081)*Math.sin(PI*(.063+.747*u))**.76
      return vec(x-v*sweep,y+sign*(-.007+v*rise),0)
    },fin,Mat.fin,{light})
    if(lod===2) continue
    mesh.patch(5,2,(u,v)=>vec(.278-.179*v-.018*u,-.036-.026*u-.146*v*(u-.43),
      sign*(.063-.007*u+.064*v)),fin,Mat.fin,{light})
    const p=vec(.426,-.008,.051*sign)
    oval(mesh,p,vec(.026,.026,.008),[.878,.624,.417],Mat.eye,lod?6:10,{light})
    oval(mesh,vec(.429,-.008,.058*sign),vec(.016,.016,.006),[.026,.03,.021],Mat.eye,lod?5:8,{light})
  }
  if(display) mesh.patch(2,4,(u,v)=>vec(.231+.005*(u-.5)-.139*v**1.61,.159+.146*v,0),fin,Mat.fin,{light})
  return mesh.finish()
}

export const lyretail=(lod:number)=>basslet(lod,true)
