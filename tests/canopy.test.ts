import { test } from 'node:test'
import assert from 'node:assert/strict'
import { readFile } from 'node:fs/promises'
import { bake } from '../art/canopies.mjs'
import { load,T } from '../tools/skins.mjs'
import { vec } from '../src/core/math.ts'
import { STRIDE } from '../src/geometry/mesh.ts'
import { reefs } from '../src/geometry/reef.ts'
import { boundary,smallGrowth } from '../src/world/colonies.ts'
import { separation } from '../src/world/solids.ts'

test('the folded canopy intervals track the three resident and pending meshes',async()=>{
  assert.equal(await bake(),await readFile(new URL('../src/world/sections.ts',import.meta.url),'utf8'))
})

test('inclined plates retain their vertices and triangle interiors through seasonal growth',async()=>{
  for(const [model,id] of [['indigo',40],['peony',4130],['ember',230]] as const) {
    const host={model,p:vec(700,-7,177),priority:0,size:1.93,yaw:1.311,phase:id===4130?2.657:3.34,
      tone:1,pitch:.527,fixed:false}
    const proxy=smallGrowth(host)
    const obstacle=boundary(host)!
    assert(obstacle.field && obstacle.field.length)
    const q=new T.Vector3(),v=new T.Vector3()
    const frame=new T.Euler(host.pitch,host.yaw,0,'YXZ')
    const rotation=new T.Matrix4().makeRotationFromEuler(frame)
    let max=-Infinity,n=0
    function point(x:number,y:number,z:number) {
      v.set(x,y,z).applyMatrix4(rotation)
      for(const growth of [.915,1.017,1.085]) {
        q.copy(v).multiplyScalar(growth).add(host.p)
        max=Math.max(max,separation(obstacle,q))
      }
      n++
    }
    for(let lod=0;lod<3;lod++) {
      const root=await load(id+lod)
      const size=host.size*(id===230?1:1.27)
      root.traverse(o=>{
        if(!o.isMesh) return
        const s=size*o.scale.x
        const {attributes:{position:p},index}=o.geometry
        if(o.isInstancedMesh) {
          assert(id===230 && lod===0 && o.material.name==='m76')
          const turn=new T.Matrix4(),tip=new T.Vector3()
          for(let k=0;k<o.count;k++){
            o.getMatrixAt(k,turn)
            tip.setFromMatrixPosition(turn).multiplyScalar(s)
            point(tip.x,tip.y,tip.z)
            for(const span of [.926,1.074]) for(let i=0;i<p.count;i++){
              tip.set(p.getX(i)*span,p.getY(i),p.getZ(i)*span).applyMatrix4(turn).multiplyScalar(s)
              point(tip.x,tip.y,tip.z)
            }
          }
          return
        }
        for(let i=0;i<p.count;i++) point(p.getX(i)*s,p.getY(i)*s,p.getZ(i)*s)
        for(let j=0;j<index.count;j+=3) {
          const a=index.getX(j),b=index.getX(j+1),c=index.getX(j+2)
          point((p.getX(a)+p.getX(b)+p.getX(c))*s/3,
            (p.getY(a)+p.getY(b)+p.getY(c))*s/3,
            (p.getZ(a)+p.getZ(b)+p.getZ(c))*s/3)
        }
      })
      const {vertices:p}=reefs[proxy.model](lod)
      for(let j=0;j<p.length;j+=STRIDE)
        point(p[j]*proxy.size,p[j+1]*proxy.size,p[j+2]*proxy.size)
    }
    assert(n>10000 && max<=0,model+' escaped by '+max)
  }
})
