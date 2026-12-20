import assert from 'node:assert/strict'
import test from 'node:test'
import { aperture,readingLight } from '../src/ui/plate.ts'
import { markRange } from '../src/ui/dom.ts'

test('a reading surface stays inside its advancing edge and retraces it on return',()=>{
  assert.equal(aperture(.145),0)
  assert.equal(aperture(.645),1)
  for(let i=0;i<=100;i++) {
    const t=i/100
    assert(aperture(t)>=aperture(t-.01))
    assert(Math.abs(aperture(t)+aperture(.79-t)-1)<1e-8)
  }
})

test('include the feather of the writing mask before the shoulders reach the header',()=>{
  for(const height of [94,228,305,670,834.5]){
    let previous=0
    for(let i=0;i<=1000;i++){
      const t=i/1000
      const {extent,title}=readingLight(height,t)
      assert(extent>=previous)
      previous=extent
      if(aperture(t)<1) {
        assert(extent<=(height*.5-22)*aperture(t))
        assert(title<0)
      }
    }
    assert(previous>=height*.5+14)
    assert(readingLight(height,1).title>107)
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
