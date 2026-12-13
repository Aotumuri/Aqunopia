import { clamp, PI, TAU, vec, type Vec } from '../core/math.ts'
import { noise, random } from '../core/random.ts'

export const stoneSeeds={crest:946,lip:226,knoll:708}
export const rings=[46,22,9]
export const sectors=[80,34,14]

// Undercut bedding planes and cross joints cut across one another. Sample
// the same displaced surface at every resolution and for all attachments.
export function surface(seed:number) {
  const rng=random(seed)
  const strike=.46*rng()-.23, inclination=.27*rng()-.16, band=rng()*TAU
  return (u:number,v:number)=>{
    const a=u*TAU, b=(v-.5)*PI
    const x=Math.cos(a)*Math.cos(b), y=Math.sin(b), z=-Math.sin(a)*Math.cos(b)
    const run=x+.39*z, depth=z-.43*x
    const block=noise(seed,run+y*.46,depth-y*.37,.48)
    const seam=noise(seed+7,run+y*.21,depth+.11*y,.217)
    const pits=noise(seed+77,x-.48*y,z+y*.64,.091)
    const bedding=y+strike*x+inclination*z+.094*block+.038*seam
    const ledge=Math.sin(13.74*bedding+band+.24*seam)
    const edge=Math.tanh(ledge*3)
    const joint=Math.sin(8.22*run+band+1.73*y+1.18*seam+.21*pits)
    const cleft=Math.exp(-15*joint*joint)*clamp(.39+.8*block)
    const erosion=.139*block+.113*seam+.047*pits-.16*cleft
    const shelf=.049*edge+.029*Math.sin(28*bedding+band+.85*pits)
    const r=Math.pow(Math.max(.0,Math.cos(b)),.78)*(.941+erosion+shelf)
    const h=.672*y+.041*block+.046*seam+.027*pits-.026*edge
    return vec(Math.cos(a)*r+.074*y,h,-Math.sin(a)*r*.933+.043*y)
  }
}

// The upper intersection of a vertical line with the same two triangles
// per sector as Mesh.patch. Index in local XZ once per distinct outcrop.
const bins=32
const band=(x:number)=>clamp(Math.floor((x+1.5)*bins/3),0,bins-1)
const sections=new Map<number,ReturnType<typeof index>>()

function index(seed:number) {
  const n=sectors[0],m=rings[0],rock=surface(seed)
  const cells=Array.from({length:bins*bins},()=>[] as number[])
  const points:Vec[]=[]
  function triangle(a:number,b:number,c:number) {
    const p=points[a],q=points[b],r=points[c]
    const x0=band(Math.min(p.x,q.x,r.x)),z0=band(Math.min(p.z,q.z,r.z))
    const x1=band(Math.max(p.x,q.x,r.x)),z1=band(Math.max(p.z,q.z,r.z))
    for(let i=x0;i<=x1;i++) for(let j=z0;j<=z1;j++) cells[i+j*bins].push(a,b,c)
  }
  for(let j=0;j<=m;j++) for(let i=0;i<=n;i++) {
    const k=points.length
    points.push(rock(i/n,j/m))
    if(i && j) {
      triangle(k-n-2,k-n-1,k)
      triangle(k-n-2,k,k-1)
    }
  }
  return {points,cells}
}

export function crown(seed:number,x:number,z:number) {
  let shape=sections.get(seed)
  if(!shape) {
    shape=index(seed)
    sections.set(seed,shape)
  }
  const {cells,points}=shape
  const list=cells[band(x)+bins*band(z)]
  let y=-Infinity
  for(let i=0;i<list.length;i+=3) {
    const a=points[list[i]],b=points[list[i+1]],c=points[list[i+2]]
    const bx=b.x-a.x,bz=b.z-a.z,cx=c.x-a.x,cz=c.z-a.z
    const sx=x-a.x,sz=z-a.z
    const d=bx*cz-bz*cx
    if(Math.abs(d)<1e-12) continue
    const u=(sx*cz-sz*cx)/d
    if(u<0 || u>1) continue
    const v=(bx*sz-bz*sx)/d
    if(v>=0 && u+v<=1) y=Math.max(y,a.y+(b.y-a.y)*u+(c.y-a.y)*v)
  }
  return y
}
