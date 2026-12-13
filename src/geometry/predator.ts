import { PI, TAU, smooth, vec, type Color } from '../core/math.ts'
import { Mesh, Mat } from './mesh.ts'
import { blend } from './scales.ts'
import { profile } from './sections.ts'
import { oval } from './shapes.ts'
import stations from './sleeper.json' with {type:'json'}

const section=profile(stations)
const hide:Color=[.208,.214,.226]

// Last-resort outline if the detailed external geometry fails to load.
export function sleeper(lod:number) {
  const mesh=new Mesh()
  const light=()=>7
  mesh.patch([26,16,10][lod],[52,32,19][lod],(u,v)=>{
    const [x,top,bottom,width,h]=section(v)
    const y=Math.cos(TAU*u)
    return vec(x,h+y*(y>0?top-h:h-bottom),width*Math.sin(TAU*u))
  },u=>blend([.492,.463,.425],hide,smooth(-1,.29,Math.cos(TAU*u))),Mat.skin,{wrap:true,light})
  for(const x of [-.213,.006]){
    mesh.patch(9,2,(u,v)=>{
      const q=x+.042-.092*u-.024*v
      return vec(q,section((q+.501)/1.001)[1]+.031*v*Math.sin(PI*u)**.52,0)
    },hide,Mat.fin,{light})
  }
  for(const side of [-1,1]) {
    for(const pelvic of [true,false]) {
      const span=pelvic?.043:.106
      const x=pelvic?-.125:.157
      mesh.patch(7,3,(u,v)=>vec(x+.028-u*.065-v*.053,-.04-.023*v,
        side*((pelvic?.021:.058)+span*v*Math.sin(PI*u)**.51)),hide,Mat.fin,{light})
    }
    if(!lod) oval(mesh,vec(.392,.003,side*.061),vec(.009,.009,.004),[.047,.091,.142],Mat.eye,10,{light})
  }
  return mesh.finish()
}
