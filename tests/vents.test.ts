import { test } from 'node:test'
import assert from 'node:assert/strict'
import { readFile } from 'node:fs/promises'
import { bake } from '../art/vents.mjs'
import { T, load } from '../tools/skins.mjs'
import { add, distance, madd, scale, vec } from '../src/core/math.ts'
import { STRIDE } from '../src/geometry/mesh.ts'
import { chimneys } from '../src/geometry/chimneys.ts'
import { spring, tubes } from '../src/world/springs.ts'
import { Obstacles, free, separation, sweep } from '../src/world/solids.ts'

test('all deployed cuts and the procedural start are covered by the checked-in planes',async()=>{
  const source=await readFile(new URL('../src/world/vents.ts',import.meta.url),'utf8')
  assert.equal(await bake(),source)
})

const samples=[4.805,.68,3.31]

function deposit(phase:number) {
  const p=vec(-237,-265.19,249),size=5.51,yaw=1.371
  const a={p,size,yaw,phase,model:'vent',pitch:0,fixed:true,priority:0,tone:1}
  const c=size*Math.cos(yaw),s=size*Math.sin(yaw)
  const place=(x:number,y:number,z:number)=>add(p,vec(x*c+z*s,y*size,z*c-x*s))
  return {...spring(phase),a,hulls:tubes(a),place}
}

test('the rotated shells stay inside their own collision group at every detail level',async()=>{
  for(const phase of samples) {
    const {hulls,id,rows,place}=deposit(phase)
    const {vertices:v}=chimneys(rows)
    for(let i=0;i<v.length;i+=STRIDE) {
      const k=Math.round(v[i+10]*5)
      const p=place(v[i],v[i+1],v[i+2])
      assert(separation(hulls[k],p)<0)
      assert(Math.abs(Math.hypot(v[i+3],v[i+4],v[i+5])-1)<.0001)
    }
    for(let lod=0;lod<3;lod++) {
      const root=await load(id+lod)
      root.updateMatrixWorld()
      const ray=new T.Raycaster(new T.Vector3(),new T.Vector3(0,-1,0))
      for(const [x,y,z,,r] of rows) {
        ray.ray.origin.set(x,1+y,z)
        const hit=ray.intersectObject(root)[0]
        assert(hit && hit.distance>1+r && hit.distance<1+1.61*r)
      }
      const coverage=new Set()
      root.traverse(o=>{
        if(!o.isMesh) return
        const {position:p,uv,color}=o.geometry.attributes
        assert.equal(o.material.name,'m83')
        assert.equal(o.material.emissive.getHex(),0)
        assert.equal(color.itemSize,4)
        const s=o.scale.x
        for(let j=0;j<p.count;j++) {
          const k=Math.round(uv.getX(j)*5)
          coverage.add(k)
          const q=place(p.getX(j)*s,p.getY(j)*s,p.getZ(j)*s)
          assert(separation(hulls[k],q)<0)
        }
        const index=o.geometry.index
        for(let j=0;j<index.count;j+=3) {
          const group=(d:number)=>Math.round(uv.getX(index.getX(j+d))*5)
          assert(group(0)===group(1) && group(0)===group(2))
        }
      })
      assert.equal(coverage.size,6)
    }
  }
})

test('a swimmer can approach each narrow lip from above and retreat without penetrating its neighbours',()=>{
  for(const phase of samples) {
    const {a,hulls,rows,place}=deposit(phase)
    const obstacles=new Obstacles(),space={obstacles,floor:()=>-300,surface:0}
    obstacles.include(hulls,true)
    for(const [k,[x,y,z]] of rows.entries()) {
      const lip=place(x,y,z)
      assert(separation(hulls[k],lip)<0)
      const start=madd(lip,vec(0,1,0),2*a.size)
      let eye=start
      for(let i=0;i<200;i++) {
        const move=scale(vec(0,-1,0),.071)
        const q=sweep(space,eye,move)
        assert(free(space,q,.29))
        assert(distance(q,eye)<=.071001)
        eye=q
        if(obstacles.clearance(q,1)<.2905) break
      }
      assert(obstacles.clearance(eye,1)<.2905)
      assert(eye.y>lip.y+.2899)
      const back=sweep(space,eye,vec(0,1,0))
      assert(distance(eye,back)>.99 && free(space,back,.29))
    }
  }
})
