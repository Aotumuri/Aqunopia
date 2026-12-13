import { test } from 'node:test'
import assert from 'node:assert/strict'
import { climate, habitat, naturalBed, OFFICIAL, seedKey } from '../src/world/ocean.ts'
import { nursery } from '../src/world/garden.ts'
import { frozenBoundary } from '../src/world/frost.ts'
import { separation } from '../src/world/solids.ts'
import { ground } from '../src/world/ground.ts'

test('the chilled lens ends above deeper, warm or hydrothermal water',()=>{
  const seed=seedKey(OFFICIAL)
  const upper=habitat(seed,276,-54,-24)
  assert(upper.temperature< -1.85 && upper.temperature> -2.1)
  assert.equal(climate(upper,-24,-28),'ice')
  assert(upper.canopyPotential>.2 && upper.forest===0)
  for(let d=45;d<93;d++) {
    const current=habitat(seed,276,-54,-d)
    const next=habitat(seed,276,-54,-d-1)
    assert(Math.abs(current.temperature-next.temperature)<.54)
  }
  const lower=habitat(seed,276,-54,-116)
  assert(lower.temperature>0)
  assert.notEqual(climate(lower,-116,-116),'ice')
  assert(habitat(seed,0,0,-10).temperature>21)
})

test('anchor ice grows only on freezing ground and each root meets its contact volume',()=>{
  for(const [name,i,j] of [[OFFICIAL,8,-2],['Kuroshio',-10,4]] as const) {
    const seed=seedKey(name),bed=ground(naturalBed(seed))
    const grow=nursery(seed,bed)
    let ice=0,kelp=0
    const shapes=new Set()
    const original=grow.tile(i,j)
    for(let a=i-4;a<=i+4;a++) for(let b=j-4;b<=j+4;b++) {
      const garden=grow.tile(a,b)
      for(const plant of garden.items) {
        const {p,model}=plant
        const h=habitat(seed,p.x,p.z,p.y)
        if(model==='kelp' || model==='canopy') {
          kelp++
          // The holdfast originates a short distance below the bed.
          assert(habitat(seed,p.x,p.z,p.y+.31).temperature> -1.69)
        }
        if(model!=='frost') continue
        ice++
        assert(plant.fixed && h.temperature<= -1.85 && p.y===bed(p.x,p.z))
        const volume=frozenBoundary(plant)
        shapes.add(volume.planes)
        assert(separation(volume,p)<0)
        assert(garden.solids.some(v=>v.p===p && v.form==='hull' && v.planes===volume.planes))
        assert(p.y+volume.r.y<-.53)
      }
    }
    assert.deepEqual(grow.tile(i,j),original)
    assert.equal(shapes.size,3)
    assert(ice>30 && kelp>0)
  }
})
