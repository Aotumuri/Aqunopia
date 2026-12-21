import { test } from 'node:test'
import assert from 'node:assert/strict'
import { naturalBed, seedKey } from '../src/world/ocean.ts'
import { ground } from '../src/world/ground.ts'
import { nursery, type Plant } from '../src/world/garden.ts'
import { crown, stoneSeeds } from '../src/world/limestone.ts'
import { ledges, settle, substrate } from '../src/world/settlement.ts'
import { profiles } from '../src/world/profiles.ts'
import { boundary, rooted } from '../src/world/colonies.ts'
import { random } from '../src/core/random.ts'
import { vec } from '../src/core/math.ts'
import { garden } from '../src/geometry/garden.ts'
import { type Geometry, STRIDE } from '../src/geometry/mesh.ts'

// Exhaustive oracle using only the submitted Float32 triangle stream.
// Include the scattered nodules that protrude above the main surface.
function ray(g:Geometry,x:number,z:number) {
  const v=g.vertices
  let top=-Infinity
  for(let i=0;i<g.indices.length;i+=3) {
    const a=STRIDE*g.indices[i],b=STRIDE*g.indices[i+1],c=STRIDE*g.indices[i+2]
    const area=(u:number,w:number)=>(v[u]-x)*(v[w+2]-z)-(v[w]-x)*(v[u+2]-z)
    const l=area(b,c),m=area(c,a),n=area(a,b)
    if(Math.min(l,m,n)<0 && Math.max(l,m,n)>0) continue
    if(Math.abs(l+m+n)>1e-11) top=Math.max(top,(l*v[a+1]+m*v[b+1]+n*v[c+1])/(l+m+n))
  }
  return top
}

test('indexed rock intersections find the upper triangle through overhangs',()=>{
  for(const k of ['lip','crest','knoll'] as const) {
    const seed=stoneSeeds[k],mesh=garden[k](0),rng=random(seed+46)
    let inside=0
    for(let i=0;i<90;i++) {
      const x=rng()*2.42-1.21,z=rng()*2.42-1.21
      const h=ray(mesh,x,z)
      if(Number.isFinite(h)) inside++
      const q=crown(seed,x,z)
      assert(q===h || Math.abs(q-h)<.00002,k+' '+q+' instead of '+h)
      const a=1.735,cos=Math.cos(a),sin=Math.sin(a)
      const ledge={x:-3,y:-5,z:0,seed,size:2,c:cos,s:sin}
      const actual=substrate(()=>-12,[ledge],-3+2*(cos*x+sin*z),2*(cos*z-sin*x))
      assert(Math.abs(actual-Math.max(-12,-5+h*2))<.00004)
    }
    assert(inside>21 && inside<70)
  }
})

test('upright crags and deep boulders support colonies on the drawn stone',()=>{
  for(const tall of [false,true]) {
    const rock=garden[tall?'pillar':'boulder'](0)
    const rng=random(tall?618:207)
    const yaw=.724,c=Math.cos(yaw),s=Math.sin(yaw)
    const ledge={tall,x:21,y:-65,z:-14,size:5,c,s}
    let hits=0
    for(let i=0;i<120;i++) {
      const x=rng()*2.54-1.27,z=rng()*2.54-1.27
      const y=ray(rock,x,z)
      const expected=Math.max(-73,-65+y*5)
      if(y>-Infinity) hits++
      const actual=substrate(()=>-73,[ledge],21+5*(c*x+s*z),-14+5*(c*z-s*x))
      assert(Math.abs(actual-expected)<.00008)
    }
    assert(hits>22 && hits<96)
  }
})

test('opposite tile visits agree on foundations, loose fragments and solid anchors',()=>{
  for(const title of ['Aqunopia','Kuroshio','Bora','Pacifica']) {
    const seed=seedKey(title),bed=ground(naturalBed(seed))
    const first=nursery(seed,bed),second=nursery(seed,bed)
    const cells=[[-1,-1],[-1,0],[0,-1],[0,0]]
    const plots=cells.map(([x,z])=>first.tile(x,z))
    const reverse=[...cells].reverse().map(([x,z])=>second.tile(x,z)).reverse()
    const rocks=ledges(Array.from({length:16},(_,i)=>first.tile(i%4-2,Math.floor(i/4)-2)))
    let anchors=0,fragments=0,elevated=0
    for(const [i,g] of plots.entries()) {
      assert.deepEqual(g,reverse[i])
      for(const a of g.items) {
        for(const chip of a.debris??[]) {
          if(chip.model==='marl' || chip.model==='spar' || chip.model==='ledge') {
            assert(Math.abs(chip.p.y-.009*chip.size-bed(chip.p.x,chip.p.z))<1e-7)
            const plate=g.solids.find(s=>s.p===chip.p)
            assert(plate && plate.form==='hull')
            continue
          }
          const y=substrate(bed,rocks,chip.p.x,chip.p.z)
          assert(Math.abs(chip.p.y+.031*chip.size-y)<1e-7)
          fragments++
        }
        if(!rooted(a)) continue
        anchors++
        const {foot,tissue}=a
        assert(foot && tissue)
        const {x,z}=tissue.p
        assert.equal(foot.p.x,x)
        assert.equal(foot.p.z,z)
        const y=substrate(bed,rocks,x,z)
        const stride=Math.hypot(x-a.p.x,z-a.p.z)
        if(stride>0) {
          assert(stride<=.241001)
          const layer=substrate(bed,rocks,a.p.x,a.p.z,true)
          const original=substrate(bed,rocks,a.p.x,a.p.z)
          assert(Math.abs(y-layer)+.72*stride<Math.abs(original-layer))
        }
        if(y-bed(x,z)>.075) elevated++
        const height=(foot.p.y-y)/foot.size
        assert(height>=-.014 && height<.19)
        assert(Math.abs(foot.p.y-tissue.p.y)<.09*foot.size)
        const hull=g.solids.filter(s=>s.p===tissue.p)
        assert.deepEqual(hull,boundary(a)?[boundary(a)]:[])
        const support=g.solids.find(s=>s.p===foot.p)
        if(hull.length) {
          assert(support && support.form==='hull')
          assert.equal(support.planes,profiles[foot.model as keyof typeof profiles].planes)
          assert.equal(support.size,foot.size)
        } else assert(!support)
      }
    }
    assert(anchors>200 && elevated>=5 && fragments>400)
  }
})

test('a ledge that cuts through a proposed anchor leaves no invisible blocker',()=>{
  const plant:Plant={p:vec(0,-7,0),size:1,yaw:2,pitch:0,tone:1,model:'fan',phase:0,fixed:true,priority:0}
  const solid=boundary(plant)!
  const proposal={items:[plant],solids:[solid],lo:-8,hi:-5}
  const g=settle(proposal,x=>x>.02?-4:-7,[])
  assert.equal(g.items.length,0)
  assert.equal(g.solids.length,0)
  assert.equal(proposal.solids[0],solid)
  assert.equal(proposal.items[0],plant)
})

test('the exposed shelf supports the original colonies across a steep break',()=>{
  for(const [title,u,v,old] of [
    ['Bora',248.29422,-118.28483,-14.34223],
    ['Aqunopia',78.75265,51.20021,-19.19254],
    ['Aqunopia',-5.27665,-29.82647,-9.21885],
    ['Kuroshio',-405.94866,103.18966,-24.60331],
  ] as const) {
    const seed=seedKey(title),bed=ground(naturalBed(seed)),pool=nursery(seed,bed)
    const x=Math.floor(u/32),z=Math.floor(v/32)
    const plant=pool.tile(x,z).items.find(a=>Math.hypot(a.p.x-u,a.p.z-v)<1e-5)
    assert(plant?.tissue && plant.foot)
    const {foot,tissue,p}=plant
    const rocks=ledges(Array.from({length:9},(_,i)=>pool.tile(x+i%3-1,z+Math.floor(i/3)-1)))
    const support=substrate(bed,rocks,foot.p.x,foot.p.z)
    assert(Math.hypot(foot.p.x-p.x,foot.p.z-p.z)<=.33*foot.size)
    assert(Math.abs(foot.p.y-support)<.193*foot.size)
    assert(Math.abs(tissue.p.y-old)<.29)
    assert(Math.abs(tissue.p.y-foot.p.y)<.09*foot.size)
  }
})

test('check attachment on the measured substrate before generating the foot and loose chips',()=>{
  const base:Plant={p:vec(3,-9,1),size:1.3,yaw:.2,pitch:0,tone:1,model:'fan',phase:0,fixed:true,priority:0}
  const raised={...base,p:vec(-3,-7,1)}
  const bed=()=>-9
  const rock={x:-3,y:-8,z:1,seed:stoneSeeds.crest,size:1.5,c:1,s:0}
  const top=substrate(bed,[rock],-3,1)
  assert(top>bed())
  function draft(...items:Plant[]){
    return {items,solids:items.map(p=>boundary(p)!),lo:-10,hi:-3}
  }
  const both=draft(base,raised)
  const retained=settle(both,bed,[rock],undefined,false)
  assert.equal(retained.items.length,2)
  assert.deepEqual(settle(both,bed,[rock],undefined,false,()=>true),retained)
  const heights:number[]=[]
  const screened=settle(both,bed,[rock],undefined,false,(x,z,h,w)=>{
    assert.equal(h,substrate(bed,[rock],x,z))
    assert(w>0 && Math.abs(x)===3 && z===1)
    heights.push(h)
    return h>bed()
  })
  assert.deepEqual(heights,[bed(),top])
  assert.deepEqual(screened,settle(draft(raised),bed,[rock],undefined,false))
  assert.equal(both.solids.length,2)
})
