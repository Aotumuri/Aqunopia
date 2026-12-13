import { test } from 'node:test'
import assert from 'node:assert/strict'
import { dist2 } from '../src/core/math.ts'
import { naturalBed, OFFICIAL, seedKey } from '../src/world/ocean.ts'
import { ground } from '../src/world/ground.ts'
import { forestPlant } from '../src/world/kelp.ts'
import { nursery } from '../src/world/garden.ts'

const seed=seedKey(OFFICIAL)
const bed=ground(naturalBed(seed))

function forest(order:number[][]) {
  const grove=nursery(seed,bed)
  const gardens=order.map(([x,z])=>grove.tile(x,z))
  const all=gardens.flatMap(g=>g.items)
  const sites=gardens.flatMap(g=>g.items.flatMap(a=>
    (a.understory??[]).flatMap(b=>b.palm&&!g.crowded?.has(b.p)?[b]:[])))
  return {giants:all.filter(forestPlant),sites:sites.sort((a,b)=>a.p.x-b.p.x)}
}

test('understorey recruitment is stable across seams and avoids neighbouring holdfasts',()=>{
  const tiles=[[1,-3],[0,-3],[1,-2],[0,-2]]
  const {giants,sites}=forest(tiles)
  assert(sites.length>60)
  assert.deepEqual(forest(tiles.toReversed()).sites,sites)
  for(const a of sites) {
    const {site,reach}=a.palm!
    assert(site.y+reach*1.72<-.4)
    assert(Math.abs(Math.sqrt(dist2(site,a.p))-.076*a.size)<1e-8)
    for(const b of giants)
      assert(Math.hypot(b.p.x-site.x,b.p.z-site.z)>=.329+.524*reach)
    for(const b of sites) if(a!==b)
      assert(dist2(site,b.palm!.site)>=(.413*(reach+b.palm!.reach))**2)
  }
})
