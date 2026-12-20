import assert from 'node:assert/strict'
import test from 'node:test'
import { aperture } from '../src/ui/plate.ts'
import { markRange } from '../src/ui/dom.ts'

test('a reading surface stays inside its advancing edge and retraces it on return',()=>{
  assert.equal(aperture(.145),0)
  assert.equal(aperture(.645),1)
  for(let i=0;i<=100;i++) {
    const t=i/100
    assert(aperture(t)>=aperture(t-.037))
    assert(Math.abs(aperture(t)+aperture(.79-t)-1)<1e-8)
  }
})

test('instrument fills follow signed bounds and a zero depth span',()=>{
  for(const [min,max,valueAsNumber,expected] of [[-5,5,0,50],[20,80,80,100],[0,0,0,0],[.2,2.4,1.3,50]]) {
    let amount=NaN
    const style={setProperty(key:string,text:string) {
      assert.equal(key,'--amount')
      amount=parseFloat(text)
    }}
    markRange({min:String(min),max:String(max),valueAsNumber,style} as unknown as HTMLInputElement)
    assert(Math.abs(amount-expected)<1e-8)
  }
})
