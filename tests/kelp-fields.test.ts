import { test } from 'node:test'
import assert from 'node:assert/strict'
import { vec } from '../src/core/math.ts'
import { anchorSize, forestPlant, frondLength, fronds, inStand, waterColumn } from '../src/world/kelp.ts'
import { gardenSubjects } from '../src/explore/garden-subjects.ts'
import { nursery } from '../src/world/garden.ts'
import { ground } from '../src/world/ground.ts'
import { naturalBed, OFFICIAL, seedKey } from '../src/world/ocean.ts'

test('outer shelves follow both sides of each water mass without a colour step at cliffs',()=>{
  for(const key of [OFFICIAL,'Tide','岬']) {
    const seed=seedKey(key),bed=ground(naturalBed(seed))
    const value=(x:number,z:number)=>waterColumn(seed,vec(x,-8,z),bed)
    let peak=0
    for(const [u,w] of [[47,75],[160,9]]) {
      for(let i=-50;i<=50;i+=2) for(let j=-50;j<=50;j+=2) {
        const x=u+i,z=w+j,v=value(x,z)
        assert(v>=0 && v<=1)
        assert.equal(v,waterColumn(seed,vec(x,bed(x,z),z),bed))
        assert(Math.hypot(value(x+.27,z)-v,value(x,z+.27)-v)<.10*.27)
        peak=Math.max(peak,v)
      }
    }
    if(key===OFFICIAL) assert(peak>.8)
  }
})

test('spaced and mature kelp retain anchors, coherent tiers and survey identities outside the nursery',()=>{
  const seed=seedKey(OFFICIAL),bed=ground(naturalBed(seed))
  const positions=[[5,0],[5,1],[1,2],[1,3],[2,1],[3,-1],[-1,2],[0,2]]
  const A=nursery(seed,bed),B=nursery(seed,bed)
  const tiles=positions.map(([x,z])=>A.tile(x,z))
  const check=positions.toReversed().map(([x,z])=>B.tile(x,z))
  assert.deepEqual(check.reverse(),tiles)
  const subjects=new Set(),starts=new Set()
  let n=0,bare=0,rich=0,skirts=0
  for(const g of tiles) {
    for(const item of g.items) {
      const tuft=item.fringe
      if(!tuft) continue
      assert(!item.understory && !item.tissue)
      assert.equal(tuft.model,'ribbon')
      const d=Math.hypot(tuft.p.x-item.p.x,tuft.p.z-item.p.z)
      assert(d>.78 && d<1.4)
      const found=gardenSubjects(vec(),[item],[])
      assert.deepEqual(found[0].p,{...tuft.p,y:tuft.p.y+.35*tuft.size})
      skirts++
    }
    for(const a of g.items.filter(forestPlant)) {
      const {p}=a,y=bed(p.x,p.z)
      assert(!inStand(p))
      assert(Math.abs(y-p.y-.31)<1e-6)
      const anchor=anchorSize(a),tip=y+.243*anchor+frondLength(a,1.085)
      assert(tip<=g.hi && tip<-.18 && frondLength(a,.915)>0)
      assert(g.solids.some(s=>s.form==='oval' && s.p.x===p.x && s.p.z===p.z && Math.abs(s.p.y-y)<1e-6))
      const support=gardenSubjects(p,[a],[{family:60,offset:vec(0,.31+.13*anchor,0)}])
      assert.equal(support.length,1)
      subjects.add(support[0].subject)
      const ids:number[]=[]
      const r={eye:vec(p.x+1,y+1,p.z),sy:.62,canvas:{height:768},visible:()=>true,
        assets:{plant(id:number){ids.push(id);return true}}}
      assert(fronds(r,a,1,1))
      const projection=anchor*768/(2*.62*Math.SQRT2)
      assert.equal(ids[0],projection>175?60:61)
      assert(ids.length>1)
      starts.add(Math.floor(ids[1]/10))
      assert(a.vigour!==undefined)
      if(a.vigour<.15) bare++
      if(a.vigour>.5) rich++
      n++
    }
  }
  assert.deepEqual(subjects,new Set(['bullKelp','canopy']))
  assert.deepEqual(starts,new Set([7,30]))
  assert(n>150 && bare>20 && rich>20 && skirts>0)
})
