import { test } from 'node:test'
import assert from 'node:assert/strict'
import { load } from '../tools/skins.mjs'

test('a strip, its teeth and its torn end share one attachment at every level',async()=>{
  for(const id of [70,71,72,80,81,82,300,301,302]) {
    const object=await load(id)
    const nearest=new Map<string,number>()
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
        keys.push(k)
      }
      for(let i=0;i<index.count;i+=3) {
        const key=keys[index.getX(i)]
        assert.equal(key,keys[index.getX(i+1)])
        assert.equal(key,keys[index.getX(i+2)])
      }
    })
    assert.equal(nearest.size,id<80?73:id<300?47:32)
    // A floating strap's base is a ring about its pivot. A giant leaf
    // starts at a single vertex inside the gas chamber.
    assert(Math.max(...nearest.values())<=(id>=300?.0005:0))
  }
})
