import assert from 'node:assert/strict'
import { readFile } from 'node:fs/promises'
import test from 'node:test'
import { regions,reserve } from '../art/reserve.mjs'
import { T,load,meshes,swimmer } from '../tools/skins.mjs'
import { distance,look,madd,scale,sub,unit,vec } from '../src/core/math.ts'
import { articulation,clearance,skinPoint } from '../src/life/articulation.ts'
import { overlaps,skim } from '../src/life/contact.ts'
import { Pelagic } from '../src/life/pelagic.ts'
import { intake } from '../src/life/sail.ts'
import { OFFICIAL,seedKey } from '../src/world/ocean.ts'
import { Obstacles } from '../src/world/solids.ts'

test('contact supports match the packed swimmer at all distances',async()=>{
  assert.equal(await reserve(),await readFile(new URL('../src/life/supports.ts',import.meta.url),'utf8'))
  assert.equal(await reserve('sleeper'),await readFile(new URL('../src/life/sleeper-body.ts',import.meta.url),'utf8'))
})

for(const id of [150,151,152,200,201,202]) test('posed triangles stay inside their moving joint supports '+id,async()=>{
  const actor=swimmer(await load(id),id,()=>{})
  const kind=id>=200?'sleeper':'veil'
  const groups=regions(meshes(actor.obj),kind),v=new T.Vector3()
  for(let t=0;t<18;t++) {
    const h=t*1.3487,pitch=.372*Math.cos(t*2.3)
    const motion={beat:t*1.139,effort:.923+.5*Math.sin(t*2.61),bank:(id>=200?.038:.021)*Math.cos(t*1.98),breath:t*1.971}
    actor.pose(new T.Vector3(),Math.PI/2-h,pitch,1,motion)
    actor.obj.updateMatrixWorld(true)
    const frames=articulation(look(h,pitch),motion,kind)
    for(const {m,vertices,key} of groups) for(const j of vertices) {
      m.getVertexPosition(j,v).applyMatrix4(m.matrixWorld)
      assert(clearance(frames,v,Infinity,key).distance<0)
    }
  }
  actor.dispose()
})

function passage() {
  const sea={floor:()=>-1490,obstacles:new Obstacles(),surface:0}
  const life=new Pelagic(seedKey(OFFICIAL),sea,{})
  life.refresh(vec(-550,-454,370),36)
  const animal=life.animals.find(a=>a.kind==='veil')!
  assert(animal)
  return {sea,life,animal}
}

test('a transfer or a change of encounter settings cannot start inside the skin',()=>{
  const {life,animal:a}=passage()
  assert(overlaps(a,a.p,36))
  life.leaveRoom(a.p,36)
  assert(!life.animals.includes(a))
  life.refresh(a.p,37)
  assert(!life.animals.some(b=>overlaps(b,a.p,37)))
  assert.deepEqual(life.losses,{})
})

test('a fast approach can slide over a moving wing and leave again',()=>{
  for(const side of [-1,1]){
    const {sea,animal:a}=passage()
    a.velocity=vec(1.26,0,0)
    a.beat=.13
    let p=madd(a.p,vec(0,1,.61*side),a.size),hits=0
    for(let i=0;i<172;i++){
      a.p=madd(a.p,a.velocity,1/30)
      a.beat+=.0164
      const time=36+i/30
      const velocity=i<82?vec(1.04,-17.95,0):scale(unit(sub(p,a.p)),18)
      const next=madd(p,velocity,1/30)
      const result=skim(sea,[a],time,p,next,velocity)
      if(result) hits++
      p=result?.position??next
      const frames=articulation(a.velocity,intake(a,time))
      assert(skinPoint(frames,p,a.p,a.size,2).distance>.29)
    }
    assert(hits>9)
    assert(distance(p,a.p)>38)
  }
})
