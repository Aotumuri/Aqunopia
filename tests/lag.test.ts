import { test } from 'node:test'
import assert from 'node:assert/strict'
import { Mat, STRIDE, validate } from '../src/geometry/mesh.ts'
import { grains } from '../src/geometry/valves.ts'
import { ground } from '../src/world/ground.ts'
import { terrain } from '../src/world/terrain.ts'
import { naturalBed, seedKey } from '../src/world/ocean.ts'
import { cross, sub, vec } from '../src/core/math.ts'
import { lag, seat } from '../src/world/lag.ts'

test('valves and rubble retain a buried root and visible relief through reductions',()=>{
  for(const make of Object.values(grains)) {
    let prior=Infinity,top=0
    for(let t=0;t<3;t++) {
      const g=make(t),v=g.vertices
      assert(validate(g) && g.indices.length<prior)
      prior=g.indices.length
      let low=1,high=-1,lip=false,skirt=false
      for(let k=0;k<v.length;k+=STRIDE){
        const y=v[k+1],material=v[k+9]
        assert(Math.hypot(...v.subarray(k+3,k+6))>.85)
        if(material===Mat.rim) {
          if(y<0) skirt=true
          if(y>0) lip=true
          continue
        }
        assert(material===Mat.fragment || material===Mat.valve)
        low=Math.min(low,y)
        high=Math.max(high,y)
      }
      if(!t)top=high
      assert(low<-.006 && high>.09 && high<.36)
      assert(Math.abs(top-high)<.047)
      assert(lip && skirt)
    }
  }
})

// An exposed bank meeting the local bed at a slope steeper than
// one unit of rise per unit of run can cast a false ring around the object.
// Check every crossing before the shared displacement of the whole bed.
test('loose banks taper into the bed around all shell and rubble profiles',()=>{
  for(const [name,make] of Object.entries(grains)) for(let lod=0;lod<3;lod++) {
    const {vertices:v,indices:t}=make(lod)
    let crossed=0
    for(let i=0;i<t.length;i+=3) {
      if(v[t[i]*STRIDE+9]!==Mat.rim) continue
      const [a,b,c]=[i,i+1,i+2].map(k=>{
        const j=STRIDE*t[k]
        return vec(v[j],v[j+1],v[j+2])
      })
      if(Math.min(a.y,b.y,c.y)>=0 || Math.max(a.y,b.y,c.y)<=0) continue
      crossed++
      const n=cross(sub(b,a),sub(c,a))
      // Bound every phase of the vertex shader's inverse transpose.
      // After cancelling the common width on height and depth,
      // the horizontal normal is (width * nx, nz - shear * nx).
      const x=Math.abs(n.x)
      const slope=Math.hypot((.816+.238)*x,Math.abs(n.z)+.152*x)
      assert(slope<Math.abs(n.y),name+' level '+lod)
    }
    assert(crossed>0)
  }
})

test('slope pose matches both triangle orientations and the local rise',()=>{
  const seed=124
  const bed=(x:number,z:number)=>-7+.318*x+.184*z+.645*x*z
  const base=terrain(seed,bed,0,0,0,4)
  const floor=ground(bed)
  for(const [x,z] of [[.08,.43],[.448,.052],[1.314,1.274],[1.274,1.314]]) {
    const {y,pitch,yaw,rake}=seat(base,x,z,4)
    assert(Math.abs(y-floor(x,z))<.00001)
    const dx=(floor(x+.001,z)-y)/.001,dz=(floor(x,z+.001)-y)/.001
    assert(Math.abs(Math.tan(pitch)*Math.cos(yaw)-dx)<.001)
    assert(Math.abs(-Math.tan(pitch)*Math.sin(yaw)-dz)<.001)
    assert(rake>=0 && rake<=1)
  }
})

test('deposit positions are repeatable, respect exclusions and remain inside their parent cell',()=>{
  const seen=new Set()
  for(const name of ['Aqunopia','Reef','Kuroshio','Drift','Snow','Beacon']){
    const seed=seedKey(name),bed=naturalBed(seed),floor=ground(bed)
    const place=(i:number,j:number,occupied=false)=>
      lag(seed,terrain(seed,bed,i,j,0,4),i,j,4,()=>occupied)
    const items=place(-1,-2)
    assert(items.length>0)
    for(const item of items) {
      const {x,y,z}=item.p
      assert(x>=-4 && x<0 && z>=-8 && z< -4)
      assert(Math.abs(y-floor(x,z))<.00001)
      assert(item.tone>=0 && item.tone<=1)
      assert(item.size>.01 && item.size<.11 && item.castShadow===false)
      assert(Object.hasOwn(grains,item.model))
      seen.add(item.model)
    }
    assert.deepEqual(place(-1,-2,true),[])
    place(0,-1)
    assert.deepEqual(place(-1,-2),items)
  }
  assert.equal(seen.size,Object.keys(grains).length)
  for(const bed of [()=>-.41,()=>-87,(x:number)=>-6-2*x]) {
    assert.deepEqual(lag(7,terrain(7,bed,0,0,0,4),0,0,4),[])
  }
})
