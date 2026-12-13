import { mix, TAU, vec, type Color } from '../core/math.ts'
import { Mat, Mesh } from './mesh.ts'
import { profile } from './sections.ts'
import { oval } from './shapes.ts'
import outline from './idol.json' with {type:'json'}

// Same stations as the rigged fish. Keep the snout, the sweep of the
// third dorsal spine and the dark concave tail legible while streaming.
const body=profile(outline.profile)
const flag=profile(outline.pennant.map(([x,y],i)=>[i,x,y]))
const back=profile(outline.mast), belly=profile(outline.keel)
const pale:Color=[.688,.703,.727],dark:Color=[.094,.092,.157]
const light=()=>8

export function idol(lod:number) {
  const mesh=new Mesh()
  const shape=(u:number,v:number)=>{
    const [x,top,bottom,width,h]=body(v)
    const y=Math.cos(TAU*u)
    return vec(x,h+y*(y>0?top-h:h-bottom),width*Math.sin(TAU*u))
  }
  mesh.patch([30,16,9][lod],[40,22,13][lod],shape,pale,Mat.skin,{light,wrap:true})
  for(const up of [true,false]) {
    mesh.patch([24,14,10][lod],lod?1:3,(u,v)=>{
      const [,root,x,y]=(up?back:belly)(u)
      const base=body((root+.301)/.783)[up?1:2]+(up?-.016:.016)
      return vec(mix(root,x,v),mix(base,y,v),0)
    },pale,Mat.skin,{light})
  }
  mesh.patch([15,9,5][lod],2,(u,v)=>{
    const r=2*u-1
    return vec(-.282-v*(.126+.075*r*r),(.043+.091*v)*r+.009*v*r*r,0)
  },(_u,v)=>v<.99?dark:[.334,.393,.432],Mat.fin,{light})
  mesh.patch([6,4,3][lod],[22,12,7][lod],(u,v)=>{
    const [,x,y]=flag(v)
    const r=.0025+.013*(1-v)**2
    return vec(x,y+Math.cos(TAU*u)*r,Math.sin(TAU*u)*r*.397)
  },pale,Mat.fin,{light,wrap:true})
  if(lod<2) for(const s of [-1,1]) {
    oval(mesh,vec(.252,.052,.062*s),vec(.021,.021,.009),dark,Mat.eye,lod?6:11,{light})
    mesh.patch(7,2,(u,v)=>vec(.135-.138*v,.043*u-.06+.119*u*v,s*(.063+.064*v)),
      [.382,.34,.312],Mat.fin,{light})
    mesh.patch(4,2,(u,v)=>vec(.131-v*(.092+.083*(1-u)**3),-.234-.104*v+.055*v*u,
      s*(.016+.044*v)),dark,Mat.fin,{light})
  }
  return mesh.finish()
}
