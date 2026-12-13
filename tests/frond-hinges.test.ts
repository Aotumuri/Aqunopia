import { test } from 'node:test'
import assert from 'node:assert/strict'
import { load } from '../tools/skins.mjs'

test('a strip, its teeth and its torn end share one attachment at every level',async()=>{
  for(const id of [70,71,72,80,81,82,90,91,92,300,301,302]) {
    const object=await load(id)
    const nearest=new Map<string,number>()
    const lower=new Set<string>()
    object.traverse(part=>{
      if(!part.isMesh) return
      const {index,attributes:{position:p,_hinge:h}}=part.geometry
      if(!h) return
      assert(h.normalized && h.itemSize===4 && h.count===p.count)
      const keys=[]
      for(let i=0;i<p.count;i++) {
        const k=[h.getX(i),h.getY(i),h.getZ(i),h.getW(i)].join(',')
        const r=Math.hypot(h.getX(i)-p.getX(i),h.getY(i)-p.getY(i),h.getZ(i)-p.getZ(i))
        nearest.set(k,Math.min(r,nearest.get(k)??Infinity))
        if(h.getY(i)<.5) lower.add(k)
        keys.push(k)
      }
      for(let i=0;i<index.count;i+=3) {
        const key=keys[index.getX(i)]
        assert.equal(key,keys[index.getX(i+1)])
        assert.equal(key,keys[index.getX(i+2)])
      }
    })
    // Old upright shoots have shed most of their basal blades. Keep
    // the same surviving lower insertions when simplifying the crown.
    assert.equal(nearest.size,id<80?73:id<90?30:id<300?74:32)
    assert.equal(lower.size,id<80?13:id<90?5:id<300?3:0)
    // A floating strap's base is a ring about its pivot. A giant leaf
    // starts at a single vertex inside the gas chamber.
    assert(Math.max(...nearest.values())<=(id>=300?.0005:0))
  }
})

// A blade's V offset identifies its insertion before topology and UV
// reordering. A swapped branch still passes the island test in isolation.
async function crown(id:number) {
  const root=await load(id)
  const groups=new Map()
  root.traverse(part=>{
    if(!part.isMesh || !part.geometry.attributes._hinge) return
    const {_hinge:h,position:p,uv}=part.geometry.attributes
    for(let i=0;i<p.count;i++) {
      const base=[h.getX(i),h.getY(i),h.getZ(i)]
      const key=[...base,h.getW(i)].join(',')
      if(!groups.has(key)) groups.set(key,{base,heading:h.getW(i),last:Infinity,points:[]})
      const leaf=groups.get(key),v=uv.getY(i)
      if(v<leaf.last) {
        leaf.last=v
        leaf.points=[]
      }
      if(v===leaf.last) leaf.points.push([p.getX(i),p.getY(i),p.getZ(i)])
    }
  })
  return [...groups.values()].sort((a,b)=>b.last-a.last).map(({base,heading,last,points})=>{
    const tip=[0,1,2].map(k=>points.reduce((s,p)=>s+p[k],0)/points.length)
    return {base,heading,last,tip}
  })
}

test('coarser crowns retain the blade assigned to each shoulder',async()=>{
  const reference=await crown(300)
  const distance=(a:number[],b:number[])=>Math.hypot(...a.map((v,i)=>v-b[i]))
  for(const id of [301,302]) {
    const actual=await crown(id)
    assert.equal(actual.length,reference.length)
    for(const [i,leaf] of actual.entries()) {
      const match=reference[i]
      assert(distance(leaf.base,match.base)<.0025)
      assert(distance(leaf.tip,match.tip)<.006)
      assert(Math.cos(Math.PI*(leaf.heading-match.heading))>.9995)
    }
  }
})

// Coincident vertices occur at the UV seam. Weld in packed position
// space. Only the buried cut at the foot may have a free edge.
async function links(id:number) {
  const root=await load(id),sides=new Map<string,number[][]>(),vertices:number[][]=[]
  const weld=new Map<string,number>()
  root.traverse(part=>{
    if(part.material?.name!=='m62') return
    const {index,attributes:{position}}=part.geometry
    const packed=(i:number)=>{
      const p=[position.getX(i),position.getY(i),position.getZ(i)],key=p.join(',')
      if(!weld.has(key)) weld.set(key,vertices.push(p)-1)
      return weld.get(key)!
    }
    for(let i=0;i<index.count;i+=3) {
      const tri=[0,1,2].map(j=>packed(index.getX(i+j)))
      for(let j=0;j<3;j++) {
        const a=tri[j],b=tri[(j+1)%3],key=a<b?a+','+b:b+','+a
        if(!sides.has(key)) sides.set(key,[])
        sides.get(key)!.push([a,b])
      }
    }
  })
  const edges=[...sides.values()]
  let border=0
  for(const pair of edges) {
    if(pair.length===1) {
      border++
      for(const i of pair[0]) assert.equal(vertices[i][1],0)
    } else {
      assert.equal(pair.length,2)
      assert.equal(pair[0][0],pair[1][1])
    }
  }
  assert(border>=3)
  return vertices.length-edges.length+(2*edges.length-border)/3
}

test('a closed dome grows into continuous forks with consistent outward winding',async()=>{
  for(const id of [300,301]) assert.equal(await links(id),1)
  // The most distant silhouette uses eight closed overlapping branches.
  assert.equal(await links(302),1+8*2)
})
