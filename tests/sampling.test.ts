import test from 'node:test'
import assert from 'node:assert/strict'
import { coverage, sampleCount } from '../src/render/sampling.ts'

function formats(color:number[],depth:number[]|null) {
  return {
    RENDERBUFFER:1,RGBA8:2,DEPTH_COMPONENT24:3,SAMPLES:4,
    getInternalformatParameter(type:number,format:number,name:number) {
      assert.equal(type,1)
      assert.equal(name,4)
      if(format===2) return Int32Array.from(color)
      assert.equal(format,3)
      return depth ? Int32Array.from(depth):null
    },
  } as unknown as WebGL2RenderingContext
}

test('coverage uses a common color and depth format with a bounded sample count',()=>{
  assert.equal(coverage(formats([8,4,2],[2,8,4])),4)
  assert.equal(coverage(formats([2,4],[2])),2)
  assert.equal(coverage(formats([4],[2])),0)
  assert.equal(coverage(formats([2],null)),0)
  assert.equal(coverage(formats([],[])),0)
})

test('coverage accounts for actual raster area, independent of orientation',()=>{
  assert.equal(sampleCount(4,1080,1920),4)
  assert.equal(sampleCount(2,1280,800),2)
  assert.equal(sampleCount(0,800,600),0)
  assert.equal(sampleCount(4,2560,1440),0)
  assert.equal(sampleCount(4,2160,3840),0)
})
