import { lerp, scale, tint, vec, type Color } from '../core/math.ts'
import { Mat, Mesh, STRIDE } from './mesh.ts'
import { pipe } from './shapes.ts'
import { plume } from './plume.ts'
import { domes, fork, table } from './shoots.ts'

// Use sampled growth axes while a local GLB is pending and when the
// colony is too small to resolve. Each LOD preserves the tallest shoots
// and the actual elbows. Radius compensates for omitted side branches.
function spray(lod:number,axes:number[],colour:Color,girth:number) {
  const mesh=new Mesh()
  const n=Math.ceil(axes.length/7*[1,.635,.351][lod])
  const sides=[6,3,3][lod]
  const point=(i:number)=>vec(axes[i]*.01,axes[i+1]*.01,axes[i+2]*.01)
  for(let j=0;j<n;j++){
    const i=j*7,p=point(i),q=point(i+3)
    const r=(.001*axes[i+6]+girth)*[1,1.082,1.53][lod]
    const root=scale(p,.168)
    root.y=-.061
    const age=.984+.124*Math.sin(i*1.74)
    const base=tint(colour,age)
    if(lod===2) {
      pipe(mesh,[root,q],[1.2*r,.008],base,Mat.coral,sides,
        {light:(_u,v)=>.573+.51*v})
    } else if(lod===1) {
      pipe(mesh,[root,p,q],[1.23*r,r,.006],base,Mat.coral,sides,
        {light:(_u,v)=>.517+.554*v})
    } else {
      const bottom=lerp(root,p,.615)
      bottom.y+=.041
      const neck=lerp(p,q,.839)
      pipe(mesh,[root,bottom,p,neck,q],[1.29*r,1.16*r,r,.694*r,.119*r],base,Mat.coral,sides,
        {light:(_u,v)=>.372+.713*v})
    }
  }
  // The wider proxy shoots must stay inside the original solid at
  // contact. Contract around a point in the base, above the substrate.
  const k=.949
  for(let i=0;i<mesh.vertices.length;i+=STRIDE) {
    mesh.vertices[i]*=k
    mesh.vertices[i+1]=.128+(mesh.vertices[i+1]-.128)*k
    mesh.vertices[i+2]*=k
  }
  return mesh.finish()
}

export const thickets={
  plume,
  fork:(lod:number)=>spray(lod,fork,[.576,.441,.229],.011),
  table:(lod:number)=>spray(lod,table,[.477,.246,.276],.018),
  domes:(lod:number)=>spray(lod,domes,[.354,.255,.457],.016),
}
