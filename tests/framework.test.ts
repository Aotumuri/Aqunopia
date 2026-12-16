import { test } from 'node:test'
import assert from 'node:assert/strict'
import { readFile } from 'node:fs/promises'
import { bake } from '../art/outlines.mjs'
import { T, load } from '../tools/skins.mjs'
import { vec } from '../src/core/math.ts'
import { garden } from '../src/geometry/garden.ts'
import { framework } from '../src/world/framework.ts'
import type { Renderer } from '../src/render/renderer.ts'

const shelves=[['rubble',4060],['spur',4070],['talus',4080]] as const
const beds=[['marl',4090],['spar',4100],['ledge',4110]] as const

test('the measured sections match the packed models and all tiers retain their central contact',async()=>{
  assert.equal(await bake(),await readFile(new URL('../src/geometry/outlines.ts',import.meta.url),'utf8'))
  const ray=new T.Raycaster(new T.Vector3(),new T.Vector3(0,-1,0))
  for(const [name,base] of [...shelves,...beds]) {
    let last=Infinity
    for(let i=0;i<3;i++) {
      const proxy=garden[name](i)
      const root=await load(base+i)
      root.updateMatrixWorld(true)
      const mesh=root.children[0]
      assert.equal(mesh.material.name,'m77')
      assert(mesh.material.vertexColors)
      assert(!mesh.geometry.attributes.uv)
      const triangles=mesh.geometry.index.count/3
      assert(triangles<last && triangles>proxy.indices.length/3)
      last=triangles
      for(const x of [-.052,0,.052]) for(const z of [-.052,0,.052]) {
        ray.ray.origin.set(x,1,z)
        const top=ray.intersectObject(mesh)[0]
        assert(top)
        if(base<4090) assert(top.point.y>.013 && top.point.y<.077)
        else assert(top.point.y>-.009 && top.point.y<.17)
      }
    }
  }
})

test('shelf tiers use the same world placement through overlap, shade and a cold arrival',()=>{
  const eye=vec(210,-7,6)
  const p=vec(210,-7,7)
  for(const [model,base] of [...shelves,...beds]) {
    const bed=base>=4090
    const tint=bed?[1.01,1.037,1.086]:[1,1,1]
    const foot={model,p,tone:1,size:2,pitch:bed?-.287:0,phase:.49,yaw:1.23}
    let ready=false,front=false
    const calls:unknown[][]=[]
    const r={eye,canvas:{height:105},sy:1,visible:()=>front,
      assets:{outcrop(...values:unknown[]){calls.push(values);return ready}}}
    const draw=()=>framework(r as unknown as Renderer,foot,.5)
    assert(!draw())
    front=true
    assert(!draw())
    assert.equal(calls.length,0)
    r.canvas.height=850
    assert(!draw())
    assert.equal(calls.length,1)
    ready=true
    for(const [height,id,cut] of [[824,base,0],[698,base,.5],[412,base+1,0],[249,base+1,.5],[122,base+2,0]]) {
      r.canvas.height=height/(bed?.738:1)
      assert(draw())
      const [actual,weight,...rest]=calls.at(-1)!
      assert.equal(actual,id)
      assert(Math.abs(Number(weight)-cut)<1e-8)
      assert.deepEqual(rest,[vec(0,0,1),foot.yaw,1,tint,foot.pitch])
    }
  }
})
