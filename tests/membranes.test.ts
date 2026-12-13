import { test } from 'node:test'
import assert from 'node:assert/strict'
import { load, meshes } from '../tools/skins.mjs'

// Shader ribs use the raw attribute, outside sampled texture transforms.
// Trace each connected surface after GLB packing and vertex permutation.
function intervals(mesh,stride:number) {
  const {index,attributes:{uv}}=mesh.geometry
  const component=Array.from({length:uv.count},(_,i)=>i)
  function root(i:number){
    while(i!==component[i]) {
      component[i]=component[component[i]]
      i=component[i]
    }
    return i
  }
  for(let i=0;i<index.count;i+=3){
    const a=root(index.getX(i))
    component[root(index.getX(i+1))]=a
    component[root(index.getX(i+2))]=a
  }
  const spans=new Map()
  for(let i=0;i<uv.count;i++) {
    const group=root(i)
    if(!spans.has(group)) spans.set(group,[1,0,1,0])
    const b=spans.get(group)
    b[0]=Math.min(b[0],uv.getX(i))
    b[1]=Math.max(b[1],uv.getX(i))
    b[2]=Math.min(b[2],uv.getY(i))
    b[3]=Math.max(b[3],uv.getY(i))
  }
  return [...spans.values()].map(([u,w,v,t])=>[u,w*stride,v,t]).sort((a,b)=>a[1]-b[1])
}

const rays=[
  [100,'m03',40,[5,5,15,15,19,30,38]],
  [190,'m03',40,[5,5,7,16,16,17,34,35]],
  [250,'m47',64,[18,18]],
  [250,'m48',64,[6,6,19,37,47]],
] as const

for(const [base,name,stride,counts] of rays) for(let tier=0;tier<3;tier++) {
  const id=base+tier
  test('each membrane keeps its authored ray spacing on '+id+' '+name,async()=>{
    const mesh=meshes(await load(id)).find(m=>m.material.name===name)
    const spans=intervals(mesh,stride)
    assert.equal(spans.length,counts.length)
    for(const [i,[start,end,tip,root]] of spans.entries()) {
      assert(Math.abs(start)<.001 && Math.abs(counts[i]-end)<.001)
      assert(Math.abs(tip)<.001 && Math.abs(root-1)<.001)
    }
  })
}
