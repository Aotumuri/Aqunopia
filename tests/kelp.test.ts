import { test } from 'node:test'
import assert from 'node:assert/strict'
import { load,T } from '../tools/skins.mjs'
import { vec } from '../src/core/math.ts'
import { seedKey,naturalBed,OFFICIAL } from '../src/world/ocean.ts'
import { ground } from '../src/world/ground.ts'
import { Grove } from '../src/world/grove.ts'
import { Obstacles } from '../src/world/solids.ts'
import { growTile } from '../src/world/garden.ts'
import { bladeTurn, branchingWake, solitaryWake } from '../src/geometry/wake.ts'
import { anchorSize, forestPlant, frondLength, fronds, frondVisible, waterColumn } from '../src/world/kelp.ts'

const seed=seedKey(OFFICIAL)
const bed=ground(naturalBed(seed))
const garden=growTile(seed,bed,1,-3)
const giant=garden.items.filter(forestPlant)

test('established fronds attach to the bed even on a slope and fit the water column',()=>{
  assert(giant.length>=20)
  for(const a of giant) {
    const {x,y,z}=a.p
    assert(Math.abs(y+.31-bed(x,z))<1e-6)
    const reach=frondLength(a,1.085)
    const base=y+.31+.243*anchorSize(a)
    assert(reach>0)
    assert(base+reach<-.18 && base+reach<=garden.hi)
    assert.equal(waterColumn(seed,vec(x,-.4,z),bed),waterColumn(seed,a.p,bed))
  }
  assert.equal(waterColumn(seed,vec(0,-5,0),bed),0)
})

test('the productive plume retains an interior and a gradual horizontal transition',()=>{
  // Along a fast pass through the eastern edge the original colour
  // field could change by .15 per metre. Sample a moving footprint
  // across the established shelf, including the gaps between beds.
  let peak=0,steepest=0
  const step=.27
  const density=(x:number,z:number)=>waterColumn(seed,vec(x,-8,z),bed)
  for(let i=-50;i<=50;i++) for(let j=-50;j<=50;j++) {
    const x=41+i,z=-77+j
    const v=density(x,z)
    assert(v>=0 && v<=1)
    peak=Math.max(peak,v)
    steepest=Math.max(steepest,Math.hypot(density(x+step,z)-v,density(x,z+step)-v)/step)
  }
  assert(peak>.9 && steepest<.10)
})

test('the canopy remains detailed when the holdfast is far beneath the eye',()=>{
  const a=giant.find(a=>a.size>14 && a.model==='canopy')!
  const reach=frondLength(a)
  const calls=[]
  const renderer={
    eye:vec(a.p.x+.35*reach*Math.cos(a.yaw),a.p.y+reach-.7,a.p.z-.35*reach*Math.sin(a.yaw)),sy:.62,canvas:{height:960},
    assets:{plant(id,p,yaw,size,tint,flex){calls.push({id,p,yaw,size,tint,flex});return true}},
    visible:()=>true,
  }
  assert(fronds(renderer,a,1,1))
  const tall=calls.filter(o=>o.flex)
  assert(tall.some(o=>o.id===70||o.id===80))
  assert(tall.length>=3)
  assert(tall.every(o=>o.size>0 && o.p.y<0 && o.tint.every(Number.isFinite)))
  assert(new Set(tall.map(o=>o.yaw)).size===tall.length)
  const single=giant.find(a=>a.size>12 && a.model==='kelp')!
  const span=frondLength(single)
  renderer.eye=vec(single.p.x,single.p.y+.957*span,single.p.z)
  calls.length=0
  assert(fronds(renderer,single,1,1))
  assert.deepEqual(calls.filter(o=>o.flex).map(o=>o.id),[300])
  renderer.eye.y=single.p.y+.49*span
  renderer.eye.x+=8
  calls.length=0
  assert(fronds(renderer,single,1,1))
  assert.deepEqual(calls.filter(o=>o.flex).map(o=>o.id),[301])
  calls.length=0
  renderer.visible=()=>false
  assert(fronds(renderer,a,1,1))
  assert.equal(calls.length,0)
})

test('mature shoots keep the same runners through seasons without planting them in deep water',()=>{
  const a=giant.find(a=>a.size>15 && a.model==='canopy' && a.p.y+frondLength(a)>-1.2)!
  assert(a)
  const ids:number[]=[]
  const renderer={
    eye:vec(a.p.x,-2,a.p.z),sy:.62,canvas:{height:960},
    assets:{plant(id){ids.push(id);return true}},visible:()=>true,
  }
  function count(plant:typeof a,growth:number,sparse=false) {
    ids.length=0
    fronds(renderer,plant,1,growth,sparse)
    return ids.filter(id=>id>=90 && id<=92).length
  }
  const n=count(a,.915)
  assert(n>0)
  assert.equal(count(a,1.085,true),n)
  assert.equal(count({...a,p:{...a.p,y:-64}},1.085),0)
  assert.equal(count({...a,size:6},1.085),0)
  assert.equal(count({...a,model:'kelp'},1.085),0)
})

test('thinning preserves a nearby crown and a continuous distant silhouette',()=>{
  const grove=new Grove(seed,bed,new Obstacles())
  const single=giant.find(a=>a.model==='kelp' && a.size>12 && frondLength(a)>19)!
  const plant={...single,priority:1}
  grove.tiles.set('only',{garden:{items:[plant]},rocks:[],mid:plant.p,radius:64,release(){}})
  const calls=[]
  const r={
    eye:vec(),sy:.62,canvas:{height:750},reach:83,
    assets:{plant(id){calls.push(id);return true}},visible:()=>true,
  }
  const climb=(x,y)=>{
    r.eye=vec(plant.p.x+x,plant.p.y+y,plant.p.z)
    calls.length=0
    grove.draw({r},{density:.57},0)
    return calls.filter(id=>id>=300)
  }
  const height=frondLength(plant,1+.085*Math.sin(plant.phase))
  for(let y=1;y<height;y++) assert.equal(climb(0,y).length,1)
  assert.deepEqual(climb(0,.97*height),[300])
  assert.deepEqual(climb(34,.97*height),[302])
  grove.dispose()
})

test('offscreen tissue in a shaft of light casts without a colour or journal copy',()=>{
  const a=giant.find(a=>a.size>12 && a.model==='kelp')!
  const height=frondLength(a)
  const copies=[]
  const renderer={
    eye:vec(a.p.x+12,a.p.y+height*.5,a.p.z),sy:.62,canvas:{height:960},
    visible:()=>false,casts:()=>true,shaded:true,
    assets:{
      plant:()=>assert.fail('Offscreen colour submission'),
      instance:(id,p,yaw,size,tint,kind,pitch,only)=>copies.push({id,kind,only}),
    },
  }
  assert(fronds(renderer,a,1,1))
  assert.deepEqual(copies,[{id:62,kind:'tissue',only:true},{id:302,kind:'flow',only:true}])
  copies.length=0
  renderer.casts=()=>false
  assert(fronds(renderer,a,1,1))
  assert.equal(copies.length,0)
  renderer.casts=()=>true
  renderer.shaded=false
  assert(fronds(renderer,a,1,1))
  assert.equal(copies.length,0)
})

test('the observer wake preserves local orientation throughout its falloff',()=>{
  // The differential adds one outer product. Its determinant is
  // 1 + dot(gradient, bend). Bound the negative part on each closed
  // interval, including the extra give with distance from a lone stipe.
  // The basal lift term is nonnegative, as is the vertical impulse.
  const n=64
  for(const wake of [branchingWake,solitaryWake]) {
    const radius=Math.sqrt(wake.radius2)
    for(let i=0;i<n;i++) for(let j=0;j<n;j++) {
      const w=1-(i/n)**2
      const speed=4*w*(i+1)/n/radius
      const hi=(j+1)/n
      let gradient=speed,extra=0
      if('support' in wake) {
        const {support,span}=wake
        const slack=1-support
        gradient*=support+slack*hi**2*(3-2*hi)
        extra=w*w*slack*6/span*hi*(1-j/n)
      }
      assert(wake.release*(Math.hypot(1,wake.lift)*gradient+extra)<1)
    }
  }
})

// Maximum distance from target as the arm turns by at most angle in
// either direction about the local vertical. The worst orientation
// lies at a limit or directly opposite the target.
function sweptDistance(v:InstanceType<typeof T.Vector3>,pin:InstanceType<typeof T.Vector3>,target:ReturnType<typeof vec>,angle:number) {
  const x=v.x-pin.x,z=v.z-pin.z,a=target.x-pin.x,b=target.z-pin.z
  const start=Math.atan2(Math.abs(x*b-z*a),x*a+z*b)
  const limit=Math.min(Math.PI,start+angle)
  const d=x*x+z*z+a*a+b*b-2*Math.hypot(x,z)*Math.hypot(a,b)*Math.cos(limit)
  return Math.sqrt(Math.max(0,d)+(v.y-target.y)**2)
}

test('culling envelopes include all authored varieties, all tiers and the full current amplitude',async()=>{
  assert(bladeTurn.radius2<=branchingWake.radius2)
  for(const id of [70,71,72,80,81,82,90,91,92,300,301,302]) {
    const root=await load(id)
    root.updateMatrixWorld(true)
    const envelopes=[]
    const view={eye:vec(20,10,1),visible:(p,r)=>{ envelopes.push({p,r});return false }}
    frondVisible(view,vec(),1,0,id-id%10 as 70|80|90|300)
    assert.equal(envelopes.length,id<80 || (id>=90 && id<300)?5:4)
    root.traverse(part=>{
      if(!part.isMesh) return
      const {position:pos,_hinge:pin}=part.geometry.attributes
      const v=new T.Vector3(),centre=new T.Vector3(),end=new T.Vector3()
      const hinged=pin && id<300,whole=vec(0,.5,0)
      assert.equal(!!pin,['m06','m61'].includes(part.material.name))
      for(let i=0;i<pos.count;i++) {
        v.fromBufferAttribute(pos,i).applyMatrix4(part.matrixWorld)
        // Maximum rotation about the blade base, followed by both
        // components of the travelling current on the displaced tissue.
        if(pin) centre.fromBufferAttribute(pin,i).applyMatrix4(part.matrixWorld)
        const turn=pin?v.distanceTo(centre)*(hinged?.135:.081):0
        const high=v.y+(centre.y<.947?turn:0)
        const flow=Math.max(hinged?centre.y:high,0)*Math.hypot(.035+.047+.0036,.024+.006)
        if(hinged) {
          const azimuth=pin.getW(i)*Math.PI
          end.set(Math.cos(azimuth),0,Math.sin(azimuth)).multiplyScalar(bladeTurn.span).add(centre)
          // A point on this segment can activate the wake even if
          // the actual free tip lies a little short of it.
          assert(envelopes.some(({p,r})=>Math.max(centre.distanceTo(p),end.distanceTo(p))+flow<=r))
          assert(end.distanceTo(whole)+flow<.845)
        }
        const distance=p=>hinged?sweptDistance(v,centre,p,bladeTurn.angle):v.distanceTo(p)
        const pad=turn+flow
        assert(high<=1,id+' at '+i+' reaches '+high)
        assert(envelopes.some(({p,r})=>distance(p)+pad<=r))
        assert(distance(whole)+pad<.845)
      }
    })
  }
})

test('quantized tendrils, floats, serrations and tapered blade tips keep finite surface area',async()=>{
  const [a,b,c]=[new T.Vector3(),new T.Vector3(),new T.Vector3()]
  for(const id of [60,61,62,70,71,72,80,81,82,90,91,92,300,301,302]) {
    const root=await load(id),materials=new Set()
    root.traverse(o=>{
      if(!o.isMesh) return
      materials.add(o.material.name)
      const {index,attributes:{position}}=o.geometry
      for(let i=0;i<index.count;i+=3) {
        a.fromBufferAttribute(position,index.getX(i))
        b.fromBufferAttribute(position,index.getX(i+1)).sub(a)
        c.fromBufferAttribute(position,index.getX(i+2)).sub(a)
        assert(b.cross(c).lengthSq()>1e-30,'degenerate triangle in '+id+' at '+i)
      }
    })
    assert.deepEqual(materials,new Set(id<70?['m06','m07','m08']:id>=300?['m61','m62']:['m06','m07']))
  }
})
