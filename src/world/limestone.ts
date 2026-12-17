import { clamp, cross, dot, madd, PI, sub, TAU, unit, vec, type Vec } from '../core/math.ts'
import { noise, random } from '../core/random.ts'
import { bands, outcrop } from './outcrops.ts'

export const stoneSeeds={crest:946,lip:226,knoll:708}
export const rings=[68,31,11]
export const sectors=[128,54,18]

// Generation one used this surface to accept and locate stations
// inside the original channel. It no longer supports visible growth.
function surveyed(seed:number) {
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

function* stationGrowth(rock:(u:number,v:number)=>Vec,seed:number) {
  const rng=random(seed+63)
  for(let j=0;j<32;j++) {
    const u=rng(), v=.42+rng()*.439
    const p=rock(u,v)
    const n=unit(p)
    const x=unit(cross(n,vec(0,1,0))), y=cross(x,n)
    const r=.036+.142*rng()
    const phase=rng()*TAU
    const shape=(a:number,b:number)=>{
      const t=TAU*a, pitch=(b-.5)*PI
      const rim=r*Math.cos(pitch)*(1+.266*Math.sin(3*t+phase)+.142*Math.sin(7*t+b*4))
      const face=madd(madd(p,x,rim*Math.cos(t)),y,rim*.67*Math.sin(t))
      return madd(face,n,r*(.59*Math.sin(pitch)-.19+.117*Math.cos(t*4+phase)*Math.cos(pitch)))
    }
    rng() // Preserve the survey sequence after the original colour draw.
    yield {shape,cols:13,rows:7}
  }
}

// Closely set mineral lobes sit across the exposed face of a bed.
// The rim recedes into the ledge and lifts where soft layers erode.
// Independent radial coordinates keep the steep cross fractures
// from overturning as they run into the crown of a bedding plane.
export function surface(seed:number) {
  const rng=random(seed)
  const strike=.46*rng()-.23, inclination=.27*rng()-.16, band=rng()*TAU
  return (u:number,v:number)=>{
    const a=u*TAU,b=(v-.5)*PI
    const c=Math.cos(a),s=-Math.sin(a),d=Math.cos(b)
    const x=c*d, y=Math.sin(b), z=s*d
    const run=x+.39*z,depth=z-.43*x
    const block=noise(seed,run+y*.46,depth-y*.37,.48)
    const seam=noise(seed+7,run+y*.21,depth+.11*y,.217)
    const pits=noise(seed+77,x-.48*y,z+y*.64,.091)
    const tooth=noise(seed+111,x+.731*y,z-.217*y,.056)
    const vein=noise(seed+4,depth-.823*y,run+y*.811,.134)
    const bed=y+strike*x+inclination*z+.061*block+.024*seam+.009*pits
    const roll=Math.sin(13.74*bed+band+.24*seam)
    const ledge=Math.tanh(roll*2.34)
    const joint=Math.sin(8.22*run+band+1.73*y+.74*seam+.213*pits)
    const cut=Math.exp(-9*joint*joint)*clamp(.47+.76*block+.226*vein)
    const weather=.117*block+.097*seam+.033*pits+.014*tooth+.019*vein
    const shelf=.049*ledge+.027*Math.sin(28*bed+band+.64*pits)
    // Abrasion clips projecting beds near the crown.
    const cap=1.-.87*y*y
    const groove=noise(seed+81,x-.5*y,z+.542*y,.069)
    const worn=groove*(.011+.009*pits)
    const radial=1.+(.37+.63*cap)*weather+cap*shelf-.115*cut+worn
    const reach=.941*Math.pow(Math.max(0,d),.812)
    return vec((c*reach+.074*y)*radial,.672*y*radial,(s*reach*.933+.043*y)*radial)
  }
}

export function* nodules(rock:(u:number,v:number)=>Vec,seed:number,lod:number) {
  if(lod===2) return
  const rng=random(seed+63)
  for(let j=0;j<(lod?14:36);j++) {
    const u=rng(), v=.42+rng()*.439
    const p=rock(u,v),n=unit(p)
    const x=unit(cross(n,vec(0,1,0))),y=cross(n,x)
    const radius=.032+.153*rng(),phase=rng()*TAU
    const shape=(a:number,b:number)=>{
      const t=TAU*a, pitch=(b-.5)*PI,d=Math.cos(pitch)
      const lip=.154*Math.sin(3*t+phase)+.103*Math.sin(5*t+1.83*phase+b*2)
      const ledge=.058*Math.cos(7*t-b*2.13+phase)+.078*Math.cos(2*t+phase)
      const rim=radius*Math.pow(d,.78)*(1+lip+ledge)
      const h=.655*Math.sin(pitch)-.216+.154*d*Math.cos(t*2+phase)
        +.074*d*Math.sin(t*5+phase*3.1+7.32*b)
      const foot=madd(madd(p,x,rim*Math.cos(t)),y,rim*.642*Math.sin(t))
      return madd(foot,n,radius*h)
    }
    yield {shape,cols:lod?9:19,rows:lod?5:9,light:.736+.371*rng()}
  }
}

// The upper intersection of a vertical line with the same two triangles
// per sector as Mesh.patch. Index in local XZ once per distinct outcrop.
const bins=32
const band=(x:number)=>clamp(Math.floor((x+1.5)*bins/3),0,bins-1)
// Rounded down at both ends. A value outside the rock's local height
// range maps to the terminal slab, retaining possible boundary hits.
const heightBin=(y:number)=>clamp(Math.floor((y+1.5)*4096),0,65535)
const stride=5 // Three point indices and a conservative interval on Y.
const sections=new Map<number,ReturnType<typeof index>>()

type Patch={cols:number,rows:number,shape:(u:number,v:number)=>Vec}

function index(n:number,m:number,rock:Patch['shape'],forms:Iterable<Patch>) {
  const cells=Array.from({length:bins*bins},()=>[] as number[])
  const points:Vec[]=[]
  function triangle(a:number,b:number,c:number) {
    const p=points[a],q=points[b],r=points[c]
    const x0=band(Math.min(p.x,q.x,r.x)),z0=band(Math.min(p.z,q.z,r.z))
    const x1=band(Math.max(p.x,q.x,r.x)),z1=band(Math.max(p.z,q.z,r.z))
    const low=heightBin(Math.min(p.y,q.y,r.y)),high=heightBin(Math.max(p.y,q.y,r.y))
    for(let i=x0;i<=x1;i++) for(let j=z0;j<=z1;j++) cells[i+j*bins].push(a,b,c,low,high)
  }
  function patch(cols:number,rows:number,shape:typeof rock) {
    for(let j=0;j<=rows;j++) for(let i=0;i<=cols;i++) {
      const k=points.length
      points.push(shape(i/cols,j/rows))
      if(i && j) {
        triangle(k-cols-2,k-cols-1,k)
        triangle(k-cols-2,k,k-1)
      }
    }
  }
  patch(n,m,rock)
  for(const {cols,rows,shape} of forms) patch(cols,rows,shape)
  const Entry=points.length<=65536?Uint16Array:Uint32Array
  return {points,n,m,cells:cells.map(list=>new Entry(list))}
}

const stations=new Map<number,ReturnType<typeof index>>()
function indexed(seed:number,legacy=false) {
  const map=legacy?stations:sections
  let shape=map.get(seed)
  if(!shape) {
    const n=legacy?80:sectors[0],m=legacy?46:rings[0],rock=legacy?surveyed(seed):surface(seed)
    const forms=legacy?stationGrowth:nodules
    shape=index(n,m,rock,forms(rock,seed,0))
    map.set(seed,shape)
  }
  return shape
}

// Interpolate on the exact diagonal of the drawn grid. A vertical
// projection cannot reach the shaded front of an undercut.
export function faceAt(seed:number,u:number,v:number,legacy=false) {
  return face(indexed(seed,legacy),u,v)
}

function face({points,n,m}:ReturnType<typeof index>,u:number,v:number) {
  const x=(u-Math.floor(u))*n,y=clamp(v)*m
  const i=Math.min(n-1,Math.floor(x)),j=Math.min(m-1,Math.floor(y))
  const a=i+(n+1)*j
  const dx=x-i,dy=y-j,base=points[a]
  const right=points[dx>=dy?a+1:a+n+2],left=points[dx>=dy?a+n+2:a+n+1]
  const r=sub(right,base),l=sub(left,base)
  const p=madd(madd(base,r,dx>=dy?dx-dy:dx),l,dx>=dy?dy:dy-dx)
  return {p,n:unit(cross(r,l))}
}

export function crown(seed:number,x:number,z:number,legacy=false) {
  return upper(indexed(seed,legacy),x,z)
}

const crags=new Map<boolean,ReturnType<typeof index>>()
// Use the exact near mesh for deep limestone and pillars. The mobile
// fringe living on it is never part of the rock that supports a colony.
export function cragHeight(tall:boolean,x:number,z:number) {
  return upper(crag(tall),x,z)
}

export function cragFace(u:number,v:number) {
  return face(crag(false),u,v)
}

function crag(tall:boolean) {
  let shape=crags.get(tall)
  if(!shape) {
    shape=index(bands[0],bands[0]-2,outcrop(tall),[])
    crags.set(tall,shape)
  }
  return shape
}

function upper({cells,points}:ReturnType<typeof index>,x:number,z:number) {
  const list=cells[band(x)+bins*band(z)]
  let y=-Infinity
  for(let i=0;i<list.length;i+=stride) {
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

// The farthest hit along an attachment axis, in rock-local metres.
// Restrict the triangle search to the footprint of the short segment.
export function outermost(seed:number,p:Vec,d:Vec,reach:number,legacy=false) {
  const {cells,points}=indexed(seed,legacy)
  const q=madd(p,d,reach)
  const bottom=heightBin(Math.min(p.y,q.y)),top=heightBin(Math.max(p.y,q.y))
  const x0=band(Math.min(p.x,q.x)),x1=band(Math.max(p.x,q.x))
  const z0=band(Math.min(p.z,q.z)),z1=band(Math.max(p.z,q.z))
  let edge=0
  for(let x=x0;x<=x1;x++) for(let z=z0;z<=z1;z++) {
    const list=cells[x+bins*z]
    for(let i=0;i<list.length;i+=stride) {
      // The segment and this face must overlap on all three axes.
      if(list[i+3]>top || list[i+4]<bottom) continue
      const a=points[list[i]]
      const e=sub(points[list[i+1]],a),f=sub(points[list[i+2]],a)
      const h=cross(d,f),det=dot(e,h)
      if(Math.abs(det)<1e-11) continue
      const t=sub(p,a),u=dot(t,h)/det
      if(u<0 || u>1) continue
      const k=cross(t,e),v=dot(d,k)/det
      if(v<0 || u+v>1) continue
      const length=dot(f,k)/det
      if(length>edge && length<=reach) edge=length
    }
  }
  return edge
}

export interface Support {
  p:Vec
  size:number
  yaw:number
  seed:number
}

// A convex envelope bridges the recessed face where a colony can sit.
// Trace to the exposed part of its crown against the same triangles that
// the artist used for settlement, including small weathered protrusions.
export function recessed(rock:Support,eye:Vec,target:Vec,diameter:number) {
  const c=Math.cos(rock.yaw),s=Math.sin(rock.yaw)
  const local=(p:Vec)=>vec(c*p.x-s*p.z,p.y,s*p.x+c*p.z)
  const p=local(sub(target,rock.p))
  const origin=vec(p.x/rock.size,p.y/rock.size,p.z/rock.size)
  const d=local(sub(eye,target)),distance=Math.hypot(d.x,d.y,d.z)
  const hit=outermost(rock.seed,origin,unit(d),distance/rock.size)
  return hit*rock.size>diameter*.334
}
