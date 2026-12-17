import assert from 'node:assert/strict'
import { test } from 'node:test'
import { readFile } from 'node:fs/promises'
import { pathToFileURL } from 'node:url'
import { registerHooks } from 'node:module'
import { T,geometry } from '../tools/skins.mjs'
import { aliases } from '../tools/libraries.mjs'
import { separateMaps } from '../tools/shared.mjs'
import { cortex,sharedFamilies } from '../tools/tissue.mjs'
import { vases } from '../src/geometry/vases.ts'

const hooks=registerHooks({
  resolve(key,context,next) {
    if(Object.hasOwn(aliases,key))
      return {url:pathToFileURL(aliases[key]).href,shortCircuit:true}
    return next(key,context)
  },
})
const { column,vase }=await import('../src/render/vase.mjs')
hooks.deregister()

function check(root:InstanceType<typeof T.Object3D>,name:string) {
  root.updateMatrixWorld(true)
  const box=new T.Box3().setFromObject(root)
  assert(box.min.y>=-.061 && box.min.y<-.02 && box.max.y>.301 && box.max.y<.34)
  assert(box.min.x>=-.15 && box.min.x<-.11 && box.max.x>.11 && box.max.x<.15)
  assert(box.min.z>=-.12 && box.min.z<-.08 && box.max.z>.098 && box.max.z<.14)
  root.traverse(o=>{if(o.isMesh) o.material.side=T.DoubleSide})
  for(const [i,row] of vases.entries()) {
    const {at}=column(row)
    const tip=new T.Vector3().copy(at(1))
    const axis=new T.Vector3().copy(at(.75)).sub(tip).normalize()
    const ray=new T.Raycaster(tip.clone().addScaledVector(axis,-.04),axis)
    const depth=ray.intersectObject(root)[0]?.distance-.04
    assert(depth>row[5]*.00029 && depth<row[5]*.00091,name+' '+i+' depth '+depth)
    ray.ray.origin.copy(tip).addScaledVector(axis,.039)
    for(let j=0;j<9;j++) {
      const a=j*Math.PI*2/9
      ray.ray.direction.set(Math.cos(a),0,Math.sin(a))
      const hit=ray.intersectObject(root)[0]?.distance
      assert(hit>.004 && hit<.077,name+' '+i+' wall '+j+' distance '+hit)
    }
  }
}

test('five apertures retain a deep cavity and a closed sleeve at every level, including first sight',async()=>{
  assert(sharedFamilies.has(424))
  const store=new Map()
  const read=(id:number)=>readFile(new URL('../assets/'+id+'.glb',import.meta.url))
  assert.equal(vases.length,5)
  for(let level=0;level<3;level++) {
    const {slots}=separateMaps(await read(30+level),cortex,store)
    const count=store.size
    const next=separateMaps(await read(4240+level),cortex,store)
    assert.deepEqual(next.slots,slots)
    assert.equal(store.size,count)
    check(await geometry(next.compact),'packed '+level)
    check(vase(4240,level),'local '+level)
  }
})
