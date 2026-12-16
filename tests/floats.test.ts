import { test } from 'node:test'
import assert from 'node:assert/strict'
import { readFile } from 'node:fs/promises'
import { load,T } from '../tools/skins.mjs'
type Vector3=InstanceType<typeof T.Vector3>

// The holdfast, stipe and chamber use the same program. Only the
// thin chambers receive the extra transmission. Check decoded UVs.
async function packed(id:number) {
  const bin=await readFile(new URL('../assets/'+id+'.glb',import.meta.url))
  const data=JSON.parse(bin.toString('utf8',20,20+bin.readUInt32LE(12)))
  const m=data.materials.find(({name})=>name==='m07')
  const texture=m.pbrMetallicRoughness.baseColorTexture
  const transform=texture.extensions.KHR_texture_transform
  const root=await load(id)
  root.updateMatrixWorld(true)
  const pivots=new Map<string,Vector3>()
  const points:Vector3[]=[],triangles:number[][]=[]
  root.traverse(o=>{
    if(!o.isMesh) return
    const {index,attributes:{position,uv,_hinge:h}}=o.geometry
    const vertex=(attribute,i)=>new T.Vector3().fromBufferAttribute(attribute,i).applyMatrix4(o.matrixWorld)
    if(h) {
      for(let i=0;i<h.count;i++) {
        const p=vertex(h,i)
        pivots.set(p.toArray().join(','),p)
      }
    }
    if(o.material.name!=='m07') return
    const weld=new Map<string,number>()
    const ids:number[]=[]
    for(let i=0;i<position.count;i++) {
      const u=uv.getX(i)*transform.scale[0]+(transform.offset?.[0]??0)
      const sac=u>3.5
      assert(!sac || (u>3.99 && u<5.01))
      const p=vertex(position,i),key=p.toArray().join(',')
      if(sac && !weld.has(key)) weld.set(key,points.push(p)-1)
      ids.push(sac?weld.get(key)!:-1)
    }
    for(let i=0;i<index.count;i+=3) {
      const tri=[0,1,2].map(j=>ids[index.getX(i+j)])
      if(tri.every(v=>v<0)) continue
      assert(tri.every(v=>v>=0),'a triangle crosses the optical boundary')
      triangles.push(tri)
    }
  })
  return {pivots:[...pivots.values()],points,triangles}
}

function shells(points:Vector3[],triangles:number[][]) {
  const edges=new Set<string>(),parent=points.map((_,i)=>i)
  const find=(i:number):number=>i===parent[i]?i:parent[i]=find(parent[i])
  for(const tri of triangles) {
    assert.equal(new Set(tri).size,3)
    for(let i=0;i<3;i++) {
      const a=tri[i],b=tri[(i+1)%3]
      const key=a+','+b
      assert(!edges.has(key),'duplicate directed edge')
      edges.add(key)
      parent[find(a)]=find(b)
    }
  }
  for(const key of edges) assert(edges.has(key.split(',').reverse().join(',')),'open edge')
  const groups=new Map<number,number[][]>()
  for(const tri of triangles) {
    const key=find(tri[0])
    if(!groups.has(key)) groups.set(key,[])
    groups.get(key)!.push(tri)
  }
  return [...groups.values()].map(tris=>{
    const vertices=[...new Set(tris.flat())].map(i=>points[i])
    assert.equal(vertices.length-tris.length/2,2)
    const bounds=new T.Box3().setFromPoints(vertices)
    return {bounds,tris}
  })
}

// Signed solid angle about the hinge. Each pivot should be surrounded
// once by a sealed, outward-facing wall. A bounding box alone also
// accepts a leaf detached from the narrow neck.
function inside(p:Vector3,points:Vector3[],tris:number[][]) {
  let sum=0
  const cross=new T.Vector3()
  for(const tri of tris) {
    const [a,b,c]=tri.map(i=>points[i].clone().sub(p).normalize())
    sum+=2*Math.atan2(a.dot(cross.crossVectors(b,c)),1+a.dot(b)+b.dot(c)+c.dot(a))
  }
  return Math.abs(sum-4*Math.PI)<1e-6
}

test('every near and middle kelp blade grows from its own sealed float',async()=>{
  for(const id of [60,61,62,70,71,72,80,81,82,90,91,92]) {
    const {pivots,points,triangles}=await packed(id)
    const floats=shells(points,triangles)
    if(id<70 || id%10===2) {
      assert.equal(points.length,0,'no optical tag on root or distant stalk')
      continue
    }
    assert.equal(floats.length,pivots.length)
    assert(pivots.length>0)
    const claimed=new Set()
    for(const p of pivots) {
      const match=floats.filter(f=>f.bounds.containsPoint(p) && inside(p,points,f.tris))
      assert.equal(match.length,1,'ambiguous attachment on '+id+' at '+p.toArray())
      claimed.add(match[0])
    }
    assert.equal(claimed.size,floats.length)
  }
})
