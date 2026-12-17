// Intersect every triangle with the local grid before taking its
// vertical range. The rim of a large folded leaf crosses many cells.
import assert from 'node:assert/strict'
import { fileURLToPath } from 'node:url'
import { writeFile } from 'node:fs/promises'
import { load,T } from '../tools/skins.mjs'
import { reefs } from '../src/geometry/reef.ts'
import { STRIDE } from '../src/geometry/mesh.ts'

function clip(loop,axis,edge,sign) {
  const out=[]
  let a=loop.at(-1)
  for(const b of loop) {
    const ahead=(b[axis]-edge)*sign>=0
    if(ahead!==((a[axis]-edge)*sign>=0)) {
      const t=(edge-a[axis])/(b[axis]-a[axis])
      out.push(a.map((v,k)=>v+(b[k]-v)*t))
    }
    if(ahead) out.push(b)
    a=b
  }
  return out
}

function columns(side,radius) {
  const low=new Float64Array(side*side).fill(Infinity)
  const high=new Float64Array(side*side).fill(-Infinity)
  const width=2*radius/side
  const start=i=>i*width-radius
  const cell=x=>Math.floor((x+radius)/width)
  function add(a,b,c) {
    const x0=cell(Math.min(a[0],b[0],c[0])),x1=cell(Math.max(a[0],b[0],c[0]))
    const z0=cell(Math.min(a[2],b[2],c[2])),z1=cell(Math.max(a[2],b[2],c[2]))
    assert(x0>=0 && x1<side && z0>=0 && z1<side)
    for(let z=z0;z<=z1;z++) {
      const row=z0===z1?[a,b,c]:clip(clip([a,b,c],2,start(z),1),2,start(z+1),-1)
      for(let x=x0;x<=x1;x++) {
        const points=x0===x1?row:clip(clip(row,0,start(x),1),0,start(x+1),-1)
        const i=z*side+x
        for(const p of points) {
          low[i]=Math.min(low[i],p[1])
          high[i]=Math.max(high[i],p[1])
        }
      }
    }
  }
  function ball(x,y,z,r) {
    const x0=cell(x-r),x1=cell(x+r),z0=cell(z-r),z1=cell(z+r)
    assert(x0>=0 && x1<side && z0>=0 && z1<side)
    for(let row=z0;row<=z1;row++) for(let col=x0;col<=x1;col++) {
      const i=row*side+col
      low[i]=Math.min(low[i],y-r)
      high[i]=Math.max(high[i],y+r)
    }
  }
  function rows() {
    const result=[]
    for(let z=0;z<side;z++){
      const row=[]
      for(let x=0;x<side;x++){
        const i=z*side+x
        if(Number.isFinite(low[i])) row.push(Math.floor(low[i]*1000)-1,Math.ceil(high[i]*1000)+1)
        else row.push(0,0)
      }
      result.push(row)
    }
    return result
  }
  return {add,ball,rows}
}

// A cup can shrink to its attachment or spread its tentacles in any
// orientation. Bound that motion once in the local frame of the cup.
function cups(part,p,volume) {
  const frame=new T.Matrix4(),center=new T.Vector3()
  let r=0
  for(let i=0;i<p.count;i++)
    r=Math.max(r,Math.hypot(p.getX(i)*1.078,p.getY(i),p.getZ(i)*1.078))
  for(let i=0;i<part.count;i++) {
    part.getMatrixAt(i,frame)
    frame.premultiply(part.matrixWorld)
    center.setFromMatrixPosition(frame)
    volume.ball(center.x,center.y,center.z,r*frame.getMaxScaleOnAxis()+.00002)
  }
}

function visit(count,read,add) {
  const points=Array.from({length:3},()=>[0,0,0])
  for(let i=0;i<count;i+=3) {
    for(let j=0;j<3;j++) read(i+j,points[j])
    add(...points)
  }
}

export async function shape(id,proxy,scale=1,side=16,radius=.624) {
  const volume=columns(side,radius)
  for(let j=0;j<3;j++){
    const root=await load(id+j)
    root.updateMatrixWorld(true)
    root.traverse(part=>{
      if(!part.isMesh) return
      assert(part.matrixWorld.equals(part.matrix))
      assert(part.position.lengthSq()===0 && part.quaternion.w===1)
      const {index,attributes:{position:p}}=part.geometry
      if(part.isInstancedMesh){
        assert(id===230 && j===0 && part.material.name==='m76')
        cups(part,p,volume)
        return
      }
      const s=part.scale
      visit(index.count,(k,v)=>{
        const i=index.getX(k)
        v[0]=p.getX(i)*s.x
        v[1]=p.getY(i)*s.y
        v[2]=p.getZ(i)*s.z
      },volume.add)
    })
    const {vertices,indices}=reefs[proxy](j)
    visit(indices.length,(k,v)=>{
      const i=indices[k]*STRIDE
      for(let d=0;d<3;d++) v[d]=vertices[i+d]*scale
    },volume.add)
  }
  return volume.rows()
}

export async function bake(side=16,radius=.624) {
  const lines=['// Vertical limits in millimetres from node art/canopies.mjs.',
    "import { canopy } from './canopy.ts'",'']
  for(const [name,id,proxy,scale] of [['whorl',40,'duskScroll',1/.986],['plate',4130,'duskPlate',1/.986],['table',230,'table',1]]) {
    const rows=await shape(id,proxy,scale,side,radius)
    lines.push('export const '+name+'=canopy('+radius+',[')
    for(const row of rows) lines.push('  ['+row.join(',')+'],')
    lines.push('])','')
  }
  return lines.join('\n')
}

if(process.argv[1]===fileURLToPath(import.meta.url))
  await writeFile(new URL('../src/world/sections.ts',import.meta.url),await bake())
