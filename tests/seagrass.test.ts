import { test } from 'node:test'
import assert from 'node:assert/strict'
import { Mat, STRIDE } from '../src/geometry/mesh.ts'
import { seagrass } from '../src/geometry/seagrass.ts'
import { ground } from '../src/world/ground.ts'
import { nursery } from '../src/world/garden.ts'
import { naturalBed, seedKey } from '../src/world/ocean.ts'

function roots(lod:number,tape:boolean) {
  const v=seagrass(lod,tape).vertices
  const points=[]
  for(let k=0;k<v.length;k+=STRIDE) {
    assert.equal(v[k+9],Mat.grass)
    assert(Math.abs(Math.hypot(v[k+3],v[k+4],v[k+5])-1)<.001)
    const pivot=v[k+13],salt=v[k+12]
    assert(Number.isInteger(pivot) && pivot>=0 && pivot<2**20)
    if(v[k+11]===0 && (v[k+10]===0||v[k+10]===1)) {
      const x=v[k],y=v[k+1],z=v[k+2]
      assert(Math.hypot(x-(pivot%1024/1024-.5),z-(Math.floor(pivot/1024)/1024-.5))<.024)
      points.push({x,y,z,pivot,salt})
    }
  }
  return points
}

test('narrow and broad leaves keep the same packed root and motion phase at distance',()=>{
  for(const tape of [false,true]) {
    const labels=(lod:number)=>new Set(roots(lod,tape).map(a=>a.pivot+':'+a.salt))
    const near=labels(0),mid=labels(1),far=labels(2)
    assert(near.size>=32 && far.size>=10 && near.size>mid.size && mid.size>far.size)
    assert([...mid,...far].every(label=>near.has(label)))
    assert.deepEqual(near,labels(0))
  }
})

test('both edges of the sheath reach the sloping bed in different seas',()=>{
  let clumps=0
  const stems=[0,1,2].map(lod=>({eelgrass:roots(lod,false),ribbon:roots(lod,true)}))
  for(const name of ['Aqunopia','Kuroshio','12345','Bora']) {
    const key=seedKey(name), bed=ground(naturalBed(key)), field=nursery(key,bed)
    for(let a=-4;a<=4;a++) for(let b=-4;b<=4;b++) {
      for(const {model,p,understory,size,yaw} of field.tile(a,b).items) {
        if(understory || (model!=='eelgrass' && model!=='ribbon')) continue
        const s=1.085*size, c=Math.cos(yaw), t=Math.sin(yaw)
        for(const level of stems) for(const {x,y,z} of level[model]) {
          const sand=bed(p.x+s*(x*c+z*t),p.z+s*(z*c-x*t))
          assert(p.y+y*s<sand)
        }
        clumps++
      }
    }
  }
  assert(clumps>20000)
})
