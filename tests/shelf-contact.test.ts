import { test } from 'node:test'
import assert from 'node:assert/strict'
import { table } from '../src/geometry/stems.ts'
import { boundary, rooted } from '../src/world/colonies.ts'
import { nursery } from '../src/world/garden.ts'
import { separation } from '../src/world/solids.ts'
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
    ['Waxwing',67.534115,-72.963577,-77.505192],
    ['Aster',40.169178,-59.421571,-84.197772],
    ['Port',-68.591529,-37.709629,-134.190157],
    ['Haze',240.746550,-54.188603,113.089737],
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
    // The new outer skin reaches the old Port station. Its upright
    // crown now clears the ledge without any lateral move or tilt.
    if(name==='Port') {
      assert.equal(pitch,0)
      assert.equal(p.x,item.p.x)
      assert.equal(p.z,item.p.z)
      assert(substrate(bed,rocks,p.x,p.z)>bed(p.x,p.z)+.5)
    } else assert(Math.abs(pitch)>.15 && Math.abs(pitch)<Math.PI/3)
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

test('a cramped hollow allows only a short, unobstructed move of the heel',()=>{
  const seed=seedKey('Haze'),bed=ground(naturalBed(seed))
  const x=240.74655035,z=113.08973744
  const read=(blocked=false)=>{
    const pool=nursery(seed,bed,blocked?
      p=>Math.hypot(p.x-x,p.z-z)>.0001 && Math.hypot(p.x-x,p.z-z)<.085:undefined)
    const i=Math.floor(x/TILE),j=Math.floor(z/TILE)
    const plots=Array.from({length:9},(_,k)=>pool.tile(i+k%3-1,j+Math.floor(k/3)-1))
    const plant=plots.flatMap(g=>g.items).find(a=>a.model==='ember' && Math.hypot(a.p.x-x,a.p.z-z)<.00001)
    assert(plant?.foot && plant.tissue)
    const {foot,tissue,p}=plant
    const shift=Math.hypot(foot.p.x-p.x,foot.p.z-p.z)
    const top=substrate(bed,ledges(plots),foot.p.x,foot.p.z)
    assert(shift<=.165*foot.size)
    assert(Math.abs(top-foot.p.y)<.19*foot.size)
    assert.equal(tissue.p.x,foot.p.x)
    assert.equal(tissue.p.z,foot.p.z)
    return {p,shift}
  }
  const free=read(),blocked=read(true)
  assert(free.shift>.04)
  assert.equal(blocked.shift,0)
  assert.deepEqual(free.p,blocked.p)
})

test('vulnerable terminal shoots clear the sloping bed and all solid faces below the overhang',()=>{
  for(const [name,x,z] of [
    ['Carat',10.55197765,-88.25781565],['Bombay',59.41152153,-104.21643279],
  ] as const) {
    const seed=seedKey(name),bed=ground(naturalBed(seed)),pool=nursery(seed,bed)
    const i=Math.floor(x/TILE),j=Math.floor(z/TILE)
    const plots=Array.from({length:9},(_,k)=>pool.tile(i+k%3-1,j+Math.floor(k/3)-1))
    const plants=plots.flatMap(tile=>tile.items)
    const shoot=plants.find(a=>a.model==='ember' && Math.hypot(a.p.x-x,a.p.z-z)<.00001)
    assert(shoot?.tissue && shoot.foot)
    const {p,pitch,yaw,size}=shoot.tissue
    const rocks=plants.filter(a=>a.model==='boulder' || a.model==='pillar')
      .filter(a=>Math.hypot(a.p.x-x,a.p.z-z)<1.53*a.size+.95*size).map(a=>boundary(a)!)
    assert(rocks.length)
    assert.equal(shoot.foot.p.x,p.x)
    assert.equal(shoot.foot.p.z,p.z)
    assert(Math.hypot(p.x-x,p.z-z)<=.165*shoot.foot.size)
    const c=Math.cos(yaw),s=Math.sin(yaw),a=Math.cos(pitch),b=Math.sin(pitch)
    let count=0
    for(const scale of shoot.fixed?[1]:[.915,.94,.97,1,1.03,1.06,1.085]) {
      const f=.002*size*scale
      for(let k=0;k<table.length;k+=7) {
        if(table[k+6]>=0) continue
        const u=table[k+3]*f,h=table[k+4]*f,v=table[k+5]*f
        const dz=v*a+h*b
        const tip={x:p.x+u*c+dz*s,y:p.y+h*a-v*b,z:p.z+dz*c-u*s}
        const radius=-table[k+6]*f*.5
        assert(tip.y>bed(tip.x,tip.z)+radius)
        for(const wall of rocks) assert(separation(wall,tip)>radius)
        count++
      }
    }
    assert.equal(count,771*(shoot.fixed?1:7))
  }
})
