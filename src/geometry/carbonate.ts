import { noise } from '../core/random.ts'
import { mix, smooth, vec, TAU, type Color } from '../core/math.ts'
import { Mat, Mesh, STRIDE } from './mesh.ts'
import { outlines } from './outlines.ts'
import { polar } from './shapes.ts'

const colors:Color[]=[[.714,.654,.569],[.721,.56,.524],[.689,.614,.539]]
const rows=[[0,1,2,3,4,5,6,7,8,9],[0,1,2,4,5,6,8,9],[0,2,4,6,9]]

function caps(mesh:Mesh,n:number,color:Color) {
  const last=mesh.count-n-1
  for(const start of [0,last]){
    let height=0
    for(let i=start;i<start+n;i++) height+=mesh.vertices[i*STRIDE+1]
    const point=mesh.vertex(vec(0,height/n,0),vec(0,start?1:-1,0),color,Mat.carbonate)
    for(let i=start;i<start+n;i++) {
      if(start) mesh.tri(point,i,i+1)
      else mesh.tri(point,i+1,i)
    }
  }
}

// Farthest intersection on each bearing. Use the same buried core
// before the model arrives and in the low-cost distant shadow pass.
export function carbonate(lod:number,seed:number) {
  const mesh=new Mesh(),rings=rows[lod],{angles,pivot,radii:table}=outlines[seed]
  const count=table[0].length
  const turns=lod===2?8:16
  mesh.patch(turns,rings.length-1,(u,v)=>{
    const row=rings[Math.round(v*(rings.length-1))]
    const angle=angles[row],r=table[row][Math.round(u*count)%count]*.001
    return polar(u*TAU,r*Math.cos(angle),pivot+r*Math.sin(angle))
  },colors[seed%3],Mat.carbonate,{wrap:true,light:(_u,v)=>.221+.827*v})
  caps(mesh,turns,colors[seed%3])
  return mesh.finish()
}

// Quadratic interpolation stays inside the sampled contour. Pits cut
// inward towards a buried pivot. Leave the cap unbroken under the root.
export function foundation(seed:number) {
  const mesh=new Mesh(),{bed,angles,pivot,radii:table}=outlines[seed]
  const count=table[0].length
  const shell=table.map((row,i)=>row.map((mm,j)=>{
    const a=angles[i],r=mm*.001
    return polar(TAU*j/count,r*Math.cos(a),r*Math.sin(a))
  }))
  const weight=(x:number)=>x<.5?.75-x*x:.5*(1.5-x)**2
  const top=shell.length-1
  const turns=bed?96:64
  mesh.patch(turns,top*3,(u,v)=>{
    const x=count*u,y=top*v
    const p=vec()
    for(let i=Math.round(y)-1;i<=Math.round(y)+1;i++) {
      const row=shell[Math.min(top,Math.max(0,i))]
      for(let j=Math.round(x)-1;j<=Math.round(x)+1;j++) {
        const a=weight(Math.abs(y-i))*weight(Math.abs(x-j))
        const q=row[(j+count)%count]
        p.x+=q.x*a
        p.y+=q.y*a
        p.z+=q.z*a
      }
    }
    const a=noise(seed,p.x+p.y*.61,p.z-.17*p.y,.067)
    const b=noise(seed+18,p.x-.73*p.y,p.z+p.y*.314,.043)
    const trim=smooth(.062,.189,Math.hypot(p.x,p.z))
    const pit=mix(.5+.5*a,.5+.5*b,.418)
    const k=1-trim*(bed?.038:.235)*pit*pit
    return vec(p.x*k,pivot+p.y*k,p.z*k)
  },colors[seed%3],Mat.carbonate,{wrap:true})
  caps(mesh,turns,colors[seed%3])
  return mesh.finish()
}
