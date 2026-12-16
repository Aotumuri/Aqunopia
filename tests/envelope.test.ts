import { test } from 'node:test'
import assert from 'node:assert/strict'
import { readFile } from 'node:fs/promises'
import { bake, sculpture } from '../art/bounds.mjs'
import { vec } from '../src/core/math.ts'
import { envelope } from '../src/world/envelope.ts'
import { profiles } from '../src/world/profiles.ts'
import { thickets } from '../src/geometry/thicket.ts'
import { smallGrowth } from '../src/world/colonies.ts'
import { garden } from '../src/geometry/garden.ts'
import { Mat, STRIDE } from '../src/geometry/mesh.ts'
import { Obstacles, separation } from '../src/world/solids.ts'

test('rock and colony envelopes are current and contain every vertex after scale and rotation',async()=>{
  assert.equal(await bake(),await readFile(new URL('../src/world/profiles.ts',import.meta.url),'utf8'))
  const p=vec(-(2**32),-8.3,2**33)
  const yaw=1.234
  const c=Math.cos(yaw),s=Math.sin(yaw),size=2.1
  const obstacles=new Obstacles()
  function check(name:keyof typeof profiles,visit:(add:(x:number,y:number,z:number,flex?:number)=>void)=>void) {
    const volume=envelope(p,profiles[name],size,yaw)
    const remove=obstacles.include([volume])
    let max=-Infinity,count=0
    visit((x,y,z,flex=0)=>{
      for(const q of flex ? [z-flex,z+flex] : [z]) {
        const v=vec(p.x+(c*x+s*q)*size,p.y+y*size,p.z+(c*q-s*x)*size)
        max=Math.max(max,separation(volume,v),obstacles.clearance(v))
        count++
      }
    })
    assert(count>500 && max<=0,name+' escaped by '+max+' m')
    remove()
    assert.equal(obstacles.size,0)
  }
  for(const key of ['crest','lip','knoll'] as const) check(key,add=>{
    for(let i=0;i<3;i++){
      const a=garden[key](i).vertices
      for(let j=0;j<a.length;j+=STRIDE) if(a[j+9]===Mat.stone) add(a[j],a[j+1],a[j+2])
    }
  })
  for(const [key,base] of [['branch',10],['digits',240],['table',230],['fan',20],['sponge',30],['ochre',210],['whorl',40],['lobe',50],['basket',140],
    ['firn',160],['rime',170],['druse',180]] as const)
    check(key,add=>{for(let i=0;i<3;i++) sculpture(base+i,add)})
})

test('pending and distant shoots fit the same solid as their streamed host',()=>{
  for(const [model,proxy,key] of [['fan','plume','fan'],['antler','fork','branch'],['violet','domes','digits'],
    ['ember','table','table']] as const){
    assert.equal(smallGrowth(model,vec()),proxy)
    assert.equal(smallGrowth(model,vec(40,0,0)),model)
    const solid=envelope(vec(),profiles[key],1,0)
    let last=Infinity
    for(let level=0;level<3;level++){
      const {vertices:a,indices}=thickets[proxy](level)
      assert(indices.length<last)
      last=indices.length
      for(let i=0;i<a.length;i+=STRIDE) {
        const p=vec(a[i],a[i+1],a[i+2])
        assert(separation(solid,p)<=0,model+' proxy escapes at '+level)
        if(model==='fan') {
          assert.equal(a[i+9],Mat.plume)
          const reach=.089/1.25*Math.max(0,p.y)**2
          for(const sign of [-1,1])
            assert(separation(solid,{...p,z:p.z+sign*reach})<=0,'moving fan escapes at '+level)
        }
      }
    }
  }
})
