import assert from 'node:assert/strict'
import { test } from 'node:test'
import { radians, TAU } from '../src/core/math.ts'
import { azimuth, courseMark, cruiseFraction, degree } from '../src/ui/scales.ts'
import { project } from '../src/ui/horizon.ts'
import { MAX, MIN } from '../src/explore/motion.ts'

test('heading tape and course pin cross north in the short direction',()=>{
  assert.equal(degree(359.55*radians),'000°')
  assert.equal(degree(-radians),'359°')
  for(const w of [145,276,470]) {
    assert.equal(azimuth(0,w).x,w/2)
    for(const sign of [-1,1]) {
      const pin=courseMark(sign*(TAU-radians),sign*radians,w)
      assert.equal(pin.side,0)
      assert(sign*(pin.x-w/2)>0)
      assert(Math.abs(pin.x-azimuth(sign*2*radians,w).x)<1e-11)
      assert.equal(courseMark(0,sign*81*radians,w).side,sign)
    }
  }
})

test('equal cruise control steps cover equal fractions of the gauge',()=>{
  assert.equal(cruiseFraction(MIN),0)
  assert.equal(cruiseFraction(MAX),1)
  for(let i=1;i<18;i++) {
    const v=MIN*(MAX/MIN)**(i/18)
    assert(Math.abs(cruiseFraction(v)-i/18)<1e-12)
  }
})

test('the live artificial horizon tracks yaw, elevation, and the forward hemisphere',()=>{
  for(const yaw of [-1,.2,1.2,Math.PI,5,TAU]) for(const pitch of [-1.52,-.2,0,.14,.91,1.52]) {
    const centre=project(yaw,pitch,yaw,pitch)
    assert(Math.abs(centre.x)+Math.abs(centre.y)+Math.abs(centre.z-1)<1e-12)
    const waterline=project(yaw,pitch,yaw,0)
    assert(Math.abs(waterline.y-Math.sin(pitch))<1e-12)
    assert(project(yaw,pitch,yaw+Math.PI,-pitch).z<-.999)
    assert(project(yaw,pitch,yaw+radians,pitch).x>0)
  }
})
