import { test } from 'node:test'
import assert from 'node:assert/strict'
import { table } from '../src/geometry/stems.ts'
import { boundary, rooted } from '../src/world/colonies.ts'
import { nursery } from '../src/world/garden.ts'
import { ground } from '../src/world/ground.ts'
import { inStand } from '../src/world/kelp.ts'
import { naturalBed, seedKey, TILE } from '../src/world/ocean.ts'
import { ledges, substrate } from '../src/world/settlement.ts'

test('sheltered colonies keep their survey, with one hull per living and mineral surface',()=>{
  for(const name of ['Aqunopia','Bora']) {
    const seed=seedKey(name),bed=ground(naturalBed(seed))
    const pool=nursery(seed,bed),repeat=nursery(seed,bed)
    const cells=[[0,-3],[1,-3],[1,-2]]
    const plots=cells.map(([x,z])=>pool.tile(x,z))
    const reverse=[...cells].reverse().map(([x,z])=>repeat.tile(x,z)).reverse()
    let fixed=0,tilted=0
    for(const [i,tile] of plots.entries()) {
      assert.deepEqual(tile,reverse[i])
      for(const a of tile.items) {
        if(!inStand(a.p) || !rooted(a)) continue
        const {foot,tissue}=a
        assert(foot && tissue)
        assert.equal(foot.p.x,tissue.p.x)
        assert.equal(foot.p.z,tissue.p.z)
        assert.equal(foot.pitch,tissue.pitch)
        assert(Math.abs(foot.p.y-tissue.p.y)<.101*foot.size)
        if(tissue.pitch) {
          tilted++
          assert.equal(foot.yaw,tissue.yaw)
        }
        const hull=boundary(a)
        if(tissue.p!==a.p) assert(!tile.solids.some(b=>b.p===a.p))
        assert.deepEqual(tile.solids.filter(b=>b.p===tissue.p),hull?[hull]:[])
        const mineral=tile.solids.filter(b=>b.p===foot.p)
        assert.equal(mineral.length,hull?1:0)
        if(!hull) continue
        fixed++
        assert(hull.form==='hull' && mineral[0].form==='hull')
        assert.equal(hull.c,Math.cos(tissue.yaw))
        assert.equal(hull.pitchSin,Math.sin(tissue.pitch))
        assert.equal(mineral[0].pitchCos,hull.pitchCos)
        assert.equal(mineral[0].s,Math.sin(foot.yaw))
      }
    }
    assert(fixed>20 && tilted>20)
  }
})

test('the exposed edge clears the bed and an adjacent outcrop during growth',()=>{
  // Test all terminal shoots, including the ones omitted by the
  // representative points that determine the bearing.
  for(const [name,x,y,z] of [
    ['Bora',51.641664,-18.119498,-72.178190],
    ['Aster',15.827826,-72.530070,-97.412604],
    ['Oort',13.973356,-69.026532,-97.367020],
    ['Noctiluca',-77.154111,-34.709810,27.701918],
    ['Fife',-39.801591,-10.819883,45.049417],
    ['Selene',83.517092,-19.768104,60.741262],
    ['Fife',-36.201919,-9.269185,42.030256],
    ['Scab',127.319462,-24.070763,161.809588],
  ] as const) {
    const key=seedKey(name),bed=ground(naturalBed(key)),pool=nursery(key,bed)
    const i=Math.floor(x/TILE),j=Math.floor(z/TILE)
    // A satellite can belong to the tuft across the tile seam.
    const plots=Array.from({length:9},(_,k)=>pool.tile(i+k%3-1,j+Math.floor(k/3)-1))
    const item=plots.flatMap(tile=>tile.items).find(a=>Math.hypot(a.p.x-x,a.p.z-z)<.00001)
    assert(item?.tissue && item.model==='ember' && Math.abs(item.p.y-y)<.00001,name)
    const rocks=ledges(plots)
    const {p,pitch,yaw,size}=item.tissue
    const c=Math.cos(yaw),s=Math.sin(yaw),a=Math.cos(pitch),b=Math.sin(pitch)
    assert(Math.abs(pitch)>.15 && Math.abs(pitch)<Math.PI/3)
    for(const scale of item.fixed?[1]:[.915,1,1.085]) {
      const f=.002*size*scale
      for(let k=0;k<table.length;k+=7) {
        if(table[k+6]>=0) continue
        const u=table[k+3]*f,h=table[k+4]*f,v=table[k+5]*f
        const dz=v*a+h*b
        const stone=substrate(bed,rocks,p.x+u*c+dz*s,p.z+dz*c-u*s)
        assert(p.y+h*a-v*b>stone,name+' at '+scale)
      }
    }
  }
})
