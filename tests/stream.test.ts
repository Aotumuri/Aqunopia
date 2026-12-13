import assert from 'node:assert/strict'
import { test } from 'node:test'
import { look, vec } from '../src/core/math.ts'
import { tilePlan } from '../src/render/stream.ts'
import { Adaptive, presets } from '../src/render/quality.ts'
import { generate } from '../src/world/baker.ts'
import { naturalBed } from '../src/world/ocean.ts'

test('priorities affect scheduling only, all quality levels bound the resident set', () => {
  const eye = vec(1e8,-20,-396)
  for (const {reach} of Object.values(presets)) {
    const a = tilePlan(eye,look(0),reach), b = tilePlan(eye,look(Math.PI),reach)
    assert.deepEqual(new Set(a.map(j=>j.key)),new Set(b.map(j=>j.key)))
    assert(a.length < 220)
    assert.equal(a.length,new Set(a.map(j=>j.key)).size)
    assert(a.slice(0,4).every(j => j.lod===0))
    const ta = a[0], tb = b.find(j=>j.key===ta.key)!
    assert.deepEqual(generate(23,naturalBed(23),ta).data,generate(23,naturalBed(23),tb).data)
  }
})

test('quality recovery is slower than reduction and explicit overrides win', () => {
  const adaptive = new Adaptive()
  for(let i=0;i<134;i++) adaptive.frame(39)
  assert.equal(adaptive.tier,'medium')
  for(let i=0;i<200;i++) adaptive.frame(16)
  assert.equal(adaptive.tier,'medium')
  for(let i=0;i<440;i++) adaptive.frame(16)
  assert.equal(adaptive.tier,'high')
  assert.equal(adaptive.quality({tier:'low',tuning:{density:.75}}).density,.75)
})

test('sustained extreme frame times reduce fill cost while one stall does not',()=>{
  const a=new Adaptive()
  const current=()=>a.quality({tier:'auto',tuning:{}}).ratio
  a.frame(4000)
  for(let i=0;i<30;i++) a.frame(16)
  assert.equal(a.tier,'high')
  for(let i=0;i<150;i++) a.frame(460,900)
  assert.equal(a.tier,'low')
  assert(current()>=350/900 && current()<presets.low.ratio)
  assert.equal(a.quality({tier:'auto',tuning:{ratio:1.4}}).ratio,1.4)
  assert.deepEqual(a.quality({tier:'high',tuning:{}}),presets.high)
})

test('a sustained crawl during launch takes a fast path without changing manual presets',()=>{
  const a=new Adaptive()
  for(const ms of [5000,211,153,17,333,444,250,0,800,960,920]) a.frame(ms,900)
  assert.equal(a.tier,'high')
  a.frame(520,900)
  assert.equal(a.tier,'low')
  assert.equal(a.quality({tier:'auto',tuning:{}}).ratio,.5)
  assert.deepEqual(a.quality({tier:'ultra',tuning:{}}),presets.ultra)
  assert.equal(a.quality({tier:'auto',tuning:{ratio:1}}).ratio,1)
  for(let i=0;i<4;i++) a.frame(350,900)
  assert.equal(a.quality({tier:'auto',tuning:{}}).ratio,350/900)
  for(let i=0;i<710;i++) a.frame(15,900)
  assert(a.quality({tier:'auto',tuning:{}}).ratio>350/900)
})
