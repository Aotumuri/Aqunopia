import { test } from 'node:test'
import assert from 'node:assert/strict'
import { load, T } from '../tools/skins.mjs'

test('all ten lateral sheets intersect the continuous terminal sheet inside its fixed base',async()=>{
  for(const id of [4020,4021,4022]) {
    const plant=await load(id)
    plant.updateMatrixWorld(true)
    const parts=new Set()
    plant.traverse((m:InstanceType<typeof T.Mesh>)=>{
      if(!m.isMesh) return
      parts.add(m.material.name)
      if(m.material.name!=='m65') return
      const {attributes:{position:p,uv,_hinge:h},index}=m.geometry
      assert.equal(m.matrixWorld.elements[0],1.25)
      const point=(i:number)=>new T.Vector3().fromBufferAttribute(p,i)
      const bases=new Map<number,InstanceType<typeof T.Vector3>[]>()
      const faces=[]
      // In the vertex program the low hinge owns the whole central
      // sheet. Only tissue beyond the last socket can flex relative
      // to the stem. Check the decoded positions, including the far tier.
      for(let i=0;i<index.count;i+=3) {
        if(h.getY(index.getX(i))>=.39) continue
        const [a,b,c]=[i,i+1,i+2].map(j=>point(index.getX(j)))
        faces.push(new T.Triangle(a,b,c))
      }
      let support
      for(let i=0;i<h.count;i++) {
        const q=point(i),pin=new T.Vector3().fromBufferAttribute(h,i)
        if(pin.y<.39) support=pin
        assert(q.length()*1.25<1.72)
        if(pin.y<.39 || uv.getY(i)<.999) continue
        assert(q.distanceTo(pin)<.021)
        const base=bases.get(pin.y)??[]
        base.push(q)
        bases.set(pin.y,base)
      }
      assert.equal(bases.size,10)
      for(const base of bases.values()) {
        base.sort((a,b)=>a.z-b.z)
        assert(base.length>=4)
        const first=base[0],last=base.at(-1)!
        const ray=new T.Ray(first,last.clone().sub(first).normalize())
        const hit=new T.Vector3()
        assert(faces.some(t=>ray.intersectTriangle(t.a,t.b,t.c,false,hit) &&
          first.distanceTo(hit)<=first.distanceTo(last) && support.distanceTo(hit)<.224))
      }
    })
    assert.deepEqual(parts,new Set(['m65','m66']))
  }
})

test('curved blade joints follow the same sheet at every level of detail',async()=>{
  const reference=new Map<number,InstanceType<typeof T.Vector3>[]>()
  for(const id of [4020,4021,4022]) {
    const plant=await load(id)
    const stations=new Map<number,InstanceType<typeof T.Vector3>[]>()
    plant.traverse((m:InstanceType<typeof T.Mesh>)=>{
      if(!m.isMesh || m.material.name!=='m65') return
      const {_hinge:h,_flex1:a,_flex2:b}=m.geometry.attributes
      assert(a.normalized && b.normalized && a.count===h.count && b.count===h.count)
      for(let i=0;i<h.count;i++) {
        assert(Math.abs(a.getW(i)-.353)<.00002 && Math.abs(b.getW(i)-.693)<.00002)
        const key=h.getY(i)
        const points=[a,b].map(v=>new T.Vector3().fromBufferAttribute(v,i))
        if(!stations.has(key)) stations.set(key,points)
        if(id===4020) reference.set(key,points)
        for(let k=0;k<2;k++) {
          assert(points[k].equals(stations.get(key)![k]))
          assert(points[k].distanceTo(reference.get(key)![k])*1.25<.005)
        }
      }
    })
    assert.equal(stations.size,11)
  }
})
