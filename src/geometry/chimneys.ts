import { Mat, Mesh, STRIDE } from './mesh.ts'
import { TAU, tint, vec } from '../core/math.ts'

// A sealed lower tier occupies all six throats during the first load.
// The same six U lanes are used in the baked and streamed meshes.
export function chimneys(rows:readonly (readonly number[])[]) {
  const mesh=new Mesh()
  for(const [i,[x,h,z,width,mouth]] of rows.entries()) {
    const foot=i?-.119:-.237
    const outline=[
      [0,width,.21],[.18,width*(i? .95:1.527),.5],
      [.44,width,.68],[.69,(width+mouth)*.59,.97],[.87,mouth*1.19,1.14],
      [1,mouth,1.69],[.995,.54*mouth,.426],[1-.981*mouth/(h-foot),.409*mouth,.02],
    ]
    const count=i?7:11,start=mesh.count
    mesh.patch(count,outline.length-1,(u,v)=>{
      const j=Math.round(v*(outline.length-1))
      const [t,span]=outline[j]
      const s=j>=5?1:.14+.86*t**.71,a=(u%1)*TAU
      const r=span*(1+.123*Math.cos(3*a+i+5*t)+.099*Math.sin(6*a-t))
      return vec(x*s+r*Math.cos(a),foot+(h-foot)*t,z*s-r*Math.sin(a))
    },(_u,v)=>tint([.281,.246,.174],outline[Math.round(v*(outline.length-1))][2]),Mat.stone,{wrap:true})
    const end=mesh.count-count-1
    const root=mesh.vertex(vec(.14*x,foot,.14*z),vec(0,-1,0),[.02,.02,.02],Mat.stone)
    const core=mesh.vertex(vec(x,h-mouth,z),vec(0,1,0),[.003,.003,.003],Mat.stone)
    for(let j=0;j<count;j++) {
      mesh.tri(root,start+j+1,start+j)
      mesh.tri(core,end+j,end+j+1)
    }
    for(let j=start;j<mesh.count;j++) mesh.vertices[j*STRIDE+10]=i/5
  }
  return mesh.finish()
}
