import { test } from 'node:test'
import assert from 'node:assert/strict'
import { readFile } from 'node:fs/promises'
import { digest } from '../tools/shared.mjs'
import { bedOutline, bundleOutlines } from '../tools/frond-outline.mjs'
import { CrustPack, load } from '../tools/skins.mjs'
import { coatings, heightLimit, spreadLimit } from '../src/geometry/reefstone.ts'
import { STRIDE, validate } from '../src/geometry/mesh.ts'
import { naturalBed, seedKey } from '../src/world/ocean.ts'
import { overhang } from '../src/world/attachment.ts'
import { exposures, shelfReach } from '../src/world/crust.ts'
import { ground } from '../src/world/ground.ts'
import { panel } from '../src/world/pavement.ts'
import { terrain } from '../src/world/terrain.ts'

async function packet() {
  const shapes={},scales={}
  for(const family of Object.values(coatings)) for(let i=0;i<3;i++){
    const id=family+i
    const {scale,parts}=bedOutline(await readFile(new URL('../assets/'+id+'.glb',import.meta.url)))
    shapes[id]=parts
    scales[id]=scale
  }
  const {layout,content}=bundleOutlines(shapes)
  const source={layout,scales,url:'assets/k1.bin?'+digest(content).slice(0,16)}
  const lib={requests:0,failures:0,pending:0,frame:1,time:28}
  const bytes=Uint8Array.from(content)
  return {pack:new CrustPack(source,async()=>bytes.buffer,lib),lib,bytes}
}

test('one optional bed packet preserves position, colour, normal and winding of the packed masters',async()=>{
  const {pack,lib}=await packet()
  assert.equal(lib.requests,0)
  assert.equal(pack.rise(),0)
  await pack.request()
  assert.equal(lib.requests,1)
  lib.frame++
  lib.time+=.21
  assert(pack.rise()>0 && pack.rise()<1)
  lib.time+=.36
  lib.frame++
  assert.equal(pack.rise(),1)
  lib.time=0
  lib.frame++
  assert.equal(pack.rise(),1)
  for(const base of Object.values(coatings)) for(let tier=0;tier<3;tier++) {
    const id=base+tier
    const g=await load(id)
    const {geometry,scale}=g.children[0]
    const mesh=pack.geometry(id)
    assert(validate(mesh))
    assert.deepEqual(mesh.indices,Uint32Array.from(geometry.index.array))
    const v=mesh.vertices
    for(let k=0;k<v.length;k+=STRIDE){
      assert(v[k+1]<=heightLimit && Math.hypot(v[k],v[k+2])<=spreadLimit)
      for(const [j,name] of ['position','normal','color'].entries()) {
        const a=geometry.attributes[name]
        assert.equal(a.count,v.length/STRIDE)
        for(let n=0;n<3;n++) {
          const expected=a.getComponent(k/STRIDE,n)*(j===0?scale.x:1)
          assert(Math.abs(v[k+3*j+n]-expected)<1e-6)
        }
      }
    }
  }
  const bad=await packet()
  bad.bytes[421]^=1
  await bad.pack.request()
  assert.equal(bad.lib.failures,1)
  assert.equal(bad.lib.pending,0)
  assert.equal(bad.pack.geometry(4170),undefined)
})

test('a clipped fold bounds the supporting plane on both sides of a tile edge',()=>{
  const bed=(x:number,z:number)=>-8+.671*Math.cos(7.4*x+.21*z)*Math.sin(6.4*z)
  const floor=ground(bed)
  const base=panel(terrain(82,bed,0,-1,0).vertices,0,-1)
  for(const [x,z,dx,dz,r] of [[.08,1.94,.6,.31,.415],[.071,.036,-.79,.43,.295],[1.7,1.411,.07,-.9,.288]]) {
    const y=floor(x,z-2)
    const bound=overhang(base,bed,x,z,y,dx,dz,r)
    let greatest=-Infinity
    for(let a=-64;a<=64;a++) for(let b=-64;b<=64;b++) {
      const s=r*a/64,t=r*b/64
      const drop=y+s*dx+t*dz-floor(x+s,z-2+t)
      greatest=Math.max(greatest,drop)
      assert(drop<=bound+.00001)
    }
    assert(bound-greatest<.026)
  }
})

test('shoreline exposures survive changes of detail, stay rooted and clear the eye',async()=>{
  const {pack}=await packet()
  await pack.request()
  const models=new Map<number,Float32Array>()
  const seed=seedKey('Aqunopia'),bed=naturalBed(seed),floor=ground(bed)
  let count=0
  for(const [i,j] of [[-1,-1],[0,-1],[19,5]]){
    const {vertices}=terrain(seed,bed,i,j,0)
    for(let x=i*16;x<i*16+16;x+=5) for(let z=j*16;z<j*16+16;z+=5) {
      const base=panel(vertices,x,z)
      const a=exposures(seed,base,0,bed)
      assert.deepEqual(exposures(seed,base,0,bed,()=>true),[])
      for(const level of [2,1,0]) {
        const limit=[0,4,8][level]
        const high=a.filter(s=>shelfReach(s.size)>limit)
        const low=exposures(seed,base,level,bed).filter(s=>shelfReach(s.size)>limit)
        assert.deepEqual(high,low)
      }
      for(const {model,p,size,phase,yaw,pitch} of a){
        const c=Math.cos(phase),s=Math.sin(phase)
        for(let k=0;k<3;k++) {
          const id=coatings[model as keyof typeof coatings]+k
          if(!models.has(id)) models.set(id,pack.geometry(id).vertices)
          const v=models.get(id)!
          let low=Infinity,top=-Infinity
          for(let n=0;n<v.length;n+=STRIDE) {
            const dx=size*(c*v[n]+s*v[n+2]),dz=size*(c*v[n+2]-s*v[n])
            const lift=p.y+size*v[n+1]+dx*yaw+dz*pitch-floor(p.x+dx,p.z+dz)
            // The entire buried datum remains below the old surface.
            assert(lift<=size*v[n+1]-.0009)
            low=Math.min(low,lift)
            top=Math.max(top,lift)
          }
          assert(low<0 && top<=.2)
          count++
        }
      }
    }
  }
  assert.equal(models.size,12)
  assert(count>500)
})
