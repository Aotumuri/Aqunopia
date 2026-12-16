import { test } from 'node:test'
import assert from 'node:assert/strict'
import { load } from '../tools/skins.mjs'
import { frondRange } from '../src/geometry/frond-range.ts'
import { anchorSize, frondLength, fronds } from '../src/world/kelp.ts'
import { vec } from '../src/core/math.ts'

// At 700 lines and 66 degrees, an attachment under the eye spans
// enough pixels for the detailed model anywhere on the actual cord.
// Bound both independent components of the water displacement.
test('a curved surface shoot remains near at every occupied blade base',async()=>{
  const projection=700/(2*Math.tan(33*Math.PI/180))
  for(const family of [70,80,90] as const) {
    const root=await load(family)
    const checked=new Set<string>()
    root.traverse(part=>{
      const h=part.geometry?.attributes._hinge
      if(!h) return
      for(let i=0;i<h.count;i++) {
        const x=h.getX(i),y=h.getY(i),z=h.getZ(i)
        const key=[x,y,z].join(',')
        if(checked.has(key)) continue
        checked.add(key)
        for(let j=0;j<16;j++){
          const yaw=2*Math.PI*j/16,c=Math.cos(yaw),s=Math.sin(yaw)
          for(const dx of [-.051,.051]) for(const dz of [-.03,.03]){
            const u=x*c+z*s+(.035+dx)*y,v=z*c-x*s+dz*y
            const d=frondRange(vec(-u,-y,-v),1,yaw,family)
            assert(d<projection*.0098/48)
          }
        }
      }
    })
    assert(checked.size>0)
  }
})

test('the far end of a surface runner receives near detail on a thinned bank',()=>{
  const a={model:'canopy',p:vec(40,-31,-76),phase:.74,yaw:1,size:18,tone:.97,priority:1}
  const root=a.p.y+.31+.243*anchorSize(a)
  const requests=[]
  const r={eye:vec(a.p.x,-1,a.p.z),sy:.65,canvas:{height:700},visible:()=>true,
    assets:{plant(id,p,yaw,size){requests.push({id,p,yaw,size});return true}}}
  fronds(r,a,1,1,true)
  const runner=requests.find(v=>v.id>=90)
  const {size:h,yaw}=runner,c=Math.cos(yaw),s=Math.sin(yaw)
  assert(h>.97*frondLength(a))
  r.eye=vec(a.p.x+h*(.426*c-.064*s+.061),root+.99*h,a.p.z-h*(.064*c+.426*s))
  requests.length=0
  fronds(r,a,1,1,true)
  assert.equal(requests.find(v=>v.yaw===yaw).id,90)
  requests.length=0
  r.eye=vec(a.p.x+48,-1,a.p.z)
  fronds(r,a,1,1,true)
  assert.equal(requests.find(v=>v.yaw===yaw).id,92)
})
