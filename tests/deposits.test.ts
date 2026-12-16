import test from 'node:test'
import assert from 'node:assert/strict'
import { oxidizes, solidFinish, weather } from '../src/render/deposits.mjs'

function prepare(name:string) {
  const shader={vertexShader:'#include <begin_vertex>',fragmentShader:[
    '#include <lights_physical_pars_fragment>','#include <map_fragment>','#include <roughnessmap_fragment>','#include <normal_fragment_maps>',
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
  for(const kind of ['m20','m21','m24','m26','m29','m70','m80','m81']) {
    const s=prepare(kind)
    assert(solidFinish(kind))
    assert(!s.vertexShader.includes('vRest'))
    assert(!s.fragmentShader.includes('#define REST_FINISH'))
  }
})

test('a single mesh mask drives all three layers of exposed aggregate',()=>{
  const {vertexShader:v,fragmentShader:f}=prepare('m70')
  assert(v.includes('vLoss=_loss;'))
  assert(f.includes('varying float vLoss;') && f.includes('vLoss+'))
  for(const slot of ['Color','Normal','Rough']) assert(f.includes('uStone'+slot))
  for(const token of ['mix(castColor','mix(pores,worn,loss)','mix(skin,layerColor']) assert(f.includes(token))
  for(const id of ['m26','m21']) {
    const other=prepare(id)
    assert(!other.vertexShader.includes('_loss') && !other.fragmentShader.includes('vLoss'))
    assert(other.fragmentShader.includes('#include <normal_fragment_maps>'))
  }
})

test('only the two weathered alloys request the iron maps',()=>{
  for(const kind of ['m20','m21','m22','m23','m24','m25','m26','m27','m28','m29','m70','m80','m81']) {
    assert.equal(oxidizes(kind),kind==='m20' || kind==='m27')
    assert.equal(prepare(kind).fragmentShader.includes('uniform float uWear;'),oxidizes(kind))
  }
  assert(!solidFinish('m22') && !solidFinish('m23') && !solidFinish('m25'))
})

test('exposure is local to the substrate, never inferred from deposited silt',()=>{
  for(const kind of ['m20','m27','m21','m24','m26','m28','m29','m70','m80','m81']) {
    const f=prepare(kind).fragmentShader
    const base=f.indexOf('vec3 alloyBase=diffuseColor.rgb;')
    if(!oxidizes(kind)) {
      assert.equal(base,-1)
      assert(!f.includes('uWearColor'))
      continue
    }
    assert(base>=0 && base<f.indexOf('diffuseColor.rgb*='))
    assert.match(f,/alloyBase\.r-alloyBase\.b/)
    assert.match(f,/alloyBase\.g-alloyBase\.b/)
    assert.match(f,/metalnessFactor\*=1\.-worn\*cover;/)
    assert.match(f,/uWear\*\(1\.-smoothstep\(7\.,22\.,length\(relativePosition\)\)\)/)
    for(const map of ['Color','Normal','Rough']) {
      assert.equal(f.split('texture(uWear'+map+',seam)').length,2)
    }
  }
})

test('opal recovers wall depth from transformed UVs and scatters in the shared light loop',()=>{
  const {vertexShader:v,fragmentShader:f}=prepare('m80')
  assert.match(v,/frame\*=mat3\(instanceMatrix\)/)
  assert(v.includes('probeX=normalize(frame[0])'))
  assert(f.includes('float thickness=clamp(vMapUv.x') && f.includes('step(.5,vMapUv.y)'))
  assert(f.includes('textureLod(map,coord,band)') && !f.includes('#include <map_fragment>'))
  assert(f.includes('RE_Direct_Physical(') && f.includes('source.color*opalFilter*'))
  assert(f.indexOf('#define RE_Direct RE_Opal')<f.indexOf('#include <lights_fragment_begin>'))
  assert(f.indexOf('opalFilter=passing*')<f.indexOf('#include <lights_physical_fragment>'))
  assert(!f.includes('totalEmissiveRadiance'))
  for(const id of ['m20','m29','m70']) {
    const other=prepare(id)
    if(id!=='m70') assert(other.fragmentShader.includes('#include <map_fragment>'))
    assert(!other.vertexShader.includes('probeX') && !other.fragmentShader.includes('RE_Opal'))
  }
})

test('the woven scattering term stays local to the thin substrate',()=>{
  const f=prepare('m81').fragmentShader
  assert(f.includes('float rear=max(0.,-dot(n,source.direction))'))
  assert(f.includes('RE_Direct_Physical(source') && f.includes('result.directDiffuse+=source.color*tint'))
  assert(f.indexOf('#define RE_Direct RE_Woven')<f.indexOf('#include <lights_fragment_begin>'))
  assert(!f.includes('totalEmissiveRadiance'))
  for(const kind of ['m20','m21','m70','m80'])
    assert(!prepare(kind).fragmentShader.includes('RE_Woven'))
})
