import test from 'node:test'
import assert from 'node:assert/strict'
import { settings } from '../src/state/session.ts'
import { labels, languages, translator, type Label } from '../src/ui/text.ts'
import { nameOf, subjects } from '../src/ui/names.ts'

test('language changes update every observation and control using the live preferences',()=>{
  const options=settings('ja-JP')
  const tr=translator(options)
  assert.deepEqual(Object.keys(languages),['ja','en'])
  const japanese=/[\p{Script=Hiragana}\p{Script=Katakana}\p{Script=Han}]/u
  for(const [i,language] of (['ja','en'] as const).entries()) {
    options.language=language
    for(const [key,words] of Object.entries(labels)) {
      const text=tr(key as Label)
      assert.equal(text,words[i],key)
      assert(text.trim(),key)
      assert.equal(japanese.test(text),language==='ja',key)
    }
    for(const [key,words] of Object.entries(subjects)) {
      const text=nameOf(key,options)
      assert.equal(text,words[i],key)
      assert(text.trim(),key)
      assert.equal(japanese.test(text),language==='ja',key)
    }
    for(const absent of ['','toString','__proto__']) assert.equal(nameOf(absent,options),tr('feature'))
  }
})
