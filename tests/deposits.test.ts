import test from 'node:test'
import assert from 'node:assert/strict'
import { oxidizes, solidFinish, weather } from '../src/render/deposits.mjs'

function prepare(name:string) {
  const shader={vertexShader:'#include <begin_vertex>',fragmentShader:[
    '#include <lights_physical_fragment>','#include <lights_fragment_begin>','#include <opaque_fragment>',
  ].join('\n')}
  weather(shader,name)
  return shader
}

test('rigid finishes retain a metric rest frame without rebasing the lighting',()=>{
  for(const kind of ['m27','m28']) {
    const s=prepare(kind)
    assert(solidFinish(kind))
    assert.match(s.vertexShader,/vRest=vec4\(position\*units,normal.y\)/)
    assert.match(s.fragmentShader,/#define REST_FINISH\n/)
    assert.match(s.fragmentShader,/vec3 site=vRest.xyz;/)
    assert.match(s.fragmentShader,/sampleVolume\(relativePosition\+/)
  }
  for(const kind of ['m20','m21','m24','m26']) {
    const s=prepare(kind)
    assert(solidFinish(kind))
    assert(!s.vertexShader.includes('vRest'))
    assert(!s.fragmentShader.includes('#define REST_FINISH'))
  }
})

test('only the two weathered alloys request the iron maps',()=>{
  for(const kind of ['m20','m21','m22','m23','m24','m25','m26','m27','m28']) {
    assert.equal(oxidizes(kind),kind==='m20' || kind==='m27')
    assert.equal(prepare(kind).fragmentShader.includes('uniform float uWear;'),oxidizes(kind))
  }
  assert(!solidFinish('m22') && !solidFinish('m23') && !solidFinish('m25'))
})
