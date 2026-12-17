import assert from 'node:assert/strict'
import { test } from 'node:test'
import { distance, madd, unit, sub, vec } from '../src/core/math.ts'
import { garden } from '../src/geometry/garden.ts'
import { Mat, STRIDE, validate } from '../src/geometry/mesh.ts'
import { bearsGrowth, encrust, fringeGrowth } from '../src/world/epifauna.ts'
import { cragFace } from '../src/world/limestone.ts'
import { facet, separation, type Solid } from '../src/world/solids.ts'
import { type Batches } from '../src/render/batches.ts'
import { type Plant } from '../src/world/garden.ts'

const rock:Plant={p:vec(6,-41,4),model:'boulder',fixed:true,size:5.528,
  priority:0,phase:3.14,yaw:2.34,pitch:0,tone:1}
const floor=()=>-61

test('the exact limestone triangle carries vases and flexible stems even on steep faces',()=>{
  const {vertices:v,indices}=garden.boulder(0)
  const at=(i:number)=>vec(v[i*STRIDE],v[i*STRIDE+1],v[i*STRIDE+2])
  const c=Math.cos(rock.yaw),s=Math.sin(rock.yaw)
  const faces=[]
  for(let i=0;i<indices.length;i+=3)
    faces.push(facet(at(indices[i]),at(indices[i+1]),at(indices[i+2])))
  const gap=(p:ReturnType<typeof vec>)=>faces.reduce((d,f)=>Math.min(d,separation(f,p)),1)
  for(let i=0;i<8;i++) {
    const {p}=cragFace(-.74+.2931*i,.33+i*.067)
    assert(gap(p)<.000002)
  }
  const solids:Solid[]=[]
  const {vases,hydroids}=encrust(rock,floor,undefined,solids)
  assert(vases.length>=2 && hydroids.length>=2)
  assert.equal(solids.length,vases.length)
  for(const {p} of [...hydroids,...vases]) {
    const {x,y,z}=sub(p,rock.p),w=rock.size
    const local=vec((x*c-z*s)/w,y/w,(z*c+x*s)/w)
    assert(gap(local)<.000002)
  }
  for(const [i,a] of vases.entries()) {
    const axis=unit(sub(a.center,a.p))
    assert(separation(solids[i],a.p)<0)
    assert(separation(solids[i],madd(a.p,axis,.33*a.size))<0)
    assert(Math.abs(distance(a.center,a.p)-.152*a.size)<1e-7)
  }
})

test('the stratum, bed and protected spaces reject attached growth without invisible blockers',()=>{
  assert(bearsGrowth(rock))
  for(const extra of [{p:vec(0,-30)},{p:vec(0,-75)},{model:'pillar'},{size:.41}])
    assert(!bearsGrowth({...rock,...extra}))
  const solids:Solid[]=[]
  const empty={vases:[],hydroids:[]}
  assert.deepEqual(encrust(rock,()=>-2,undefined,solids),empty)
  assert.deepEqual(encrust(rock,floor,()=>true,solids),empty)
  assert.equal(solids.length,0)
  const life=encrust(rock,floor,undefined,solids)
  const altered=encrust({...rock,phase:rock.phase+.35},floor,undefined,[])
  assert.notDeepEqual(altered,life)
  assert.deepEqual(encrust(rock,floor,undefined,[]),life)
})

test('only fully seated vases can be recorded and neither animal hangs over a retiring crag',()=>{
  const life=encrust(rock,floor,undefined,[])
  const a=life.vases[0]
  const drawn:number[]=[]
  const eye=madd(a.center,unit(sub(a.center,a.p)),.91*a.size)
  const batches={r:{canvas:{height:720},sy:.69,eye,visible:()=>true,
    assets:{vase:(id:number)=>!!drawn.push(id)}},add:()=>drawn.push(0)} as unknown as Batches
  const seen:typeof life.vases=[]
  fringeGrowth(batches,rock,life,1,.64,[],seen)
  fringeGrowth(batches,rock,life,1500,0,[],seen)
  assert.equal(drawn.length,0)
  assert.equal(seen.length,0)
  fringeGrowth(batches,rock,life,9,.1,[],seen)
  assert(drawn.includes(4240))
  assert(seen.includes(a))
})

test('the stalks carry raised crowns with unit normals and common dimensions through the distance bands',()=>{
  const triangles:number[]=[]
  for(let i=0;i<=2;i++) {
    const g=garden.hydroids(i)
    assert(validate(g))
    triangles.push(g.indices.length/3)
    const v=g.vertices
    let top=-1,bottom=1
    for(let j=0;j<v.length;j+=STRIDE) {
      assert.equal(v[j+9],Mat.hydroid)
      assert(Math.abs(Math.hypot(v[j+3],v[j+4],v[j+5])-1)<.00001)
      assert(Math.hypot(v[j],v[j+1],v[j+2])+.7*v[j+1]**2<.172)
      top=Math.max(v[j+1],top)
      bottom=Math.min(v[j+1],bottom)
    }
    assert(top>.136 && top<.15 && bottom<-.026)
  }
  assert(triangles[0]>triangles[1] && triangles[1]>triangles[2])
})
