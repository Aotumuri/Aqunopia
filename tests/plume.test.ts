import { test } from 'node:test'
import assert from 'node:assert/strict'
import { lerp, vec, distance, type Vec } from '../src/core/math.ts'
import { STRIDE } from '../src/geometry/mesh.ts'
import { plume } from '../src/geometry/plume.ts'
import { stems, sprigs, twigs, buds } from '../src/geometry/sprigs.ts'

test('reduced sea fans grow from measured parent positions including after decimation',()=>{
  for(const level of [0,1,2]){
    const {vertices,indices}=plume(level)
    assert(vertices.every(Number.isFinite))
    assert(indices.every(i=>i<vertices.length/STRIDE))
    const sides=[6,4,3][level]
    let cursor=3*(sides+1)*STRIDE // holdfast
    function centre(n:number) {
      const p=vec()
      for(let j=0;j<n;j++){
        const i=cursor+j*STRIDE
        p.x+=vertices[i]/n
        p.y+=vertices[i+1]/n
        p.z+=vertices[i+2]/n
      }
      cursor+=STRIDE*(n+1)
      return p
    }
    let parents:Vec[][]=[]
    for(let rank=0;rank<4-level;rank++) {
      const group=[stems,sprigs,twigs,buds][rank]
      const stride=[43,15,9,6][rank]
      assert.equal(group.length/stride,[6,57,215,391][rank])
      const next:Vec[][]=[]
      const segments=(level?[7,1,1]:[14,4,2,1])[rank]
      for(let i=0;i<group.length;i+=stride){
        if(level && rank===3-level && i/stride%2) continue
        const axis=Array.from({length:segments+1},()=>centre(rank<2?sides:4))
        next.push(axis)
        if(!rank) continue
        const parent=parents[group[i]],f=group[i+1]/255
        assert(parent && f>=0 && f<=1)
        const t=f*(parent.length-1),j=Math.min(parent.length-2,Math.floor(t))
        assert(distance(lerp(parent[j],parent[j+1],t-j),axis[0])<1.e-6)
      }
      parents=next
    }
    assert.equal(cursor,vertices.length)
  }
})
