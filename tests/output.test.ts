import { test } from 'node:test'
import assert from 'node:assert/strict'
import { link, mkdtemp, readFile, rm, stat, symlink, utimes, writeFile } from 'node:fs/promises'
import { join } from 'node:path'
import { tmpdir } from 'node:os'
import { emit, inventory, mime } from '../tools/output.mjs'

test('build output admits explicit nested binary and attribution assets, without links or traversal',async()=>{
  const root=await mkdtemp(join(tmpdir(),'aq-site-'))
  try{
    const dir=join(root,'dist')
    const bytes=new Uint8Array([0,255,3])
    const files={'index.html':'<html></html>','assets/mesh/lod-2.glb':bytes,'notices/source.txt':'Credit'}
    await emit(dir,files)
    const index=await inventory(dir)
    assert.equal(index.get('assets/mesh/lod-2.glb'),'model/gltf-binary')
    assert.deepEqual(await readFile(join(dir,'assets/mesh/lod-2.glb')),Buffer.from(bytes))
    for(const path of ['../out.js','/root.js','a//b.js','.env','src/test.ts','bundle.js.map','a\\b.mp3'])
      assert.throws(()=>mime(path))
    await assert.rejects(emit(dir,{'index.html':''}))
    await assert.rejects(emit(dir,{...files,'INDEX.html':''}))
    await writeFile(join(root,'other.txt'),'test')
    await link(join(root,'other.txt'),join(dir,'other.txt'))
    await assert.rejects(inventory(dir))
    await rm(join(dir,'other.txt'))
    await symlink(root,join(dir,'redirect'))
    await assert.rejects(inventory(dir))
  } finally { await rm(root,{recursive:true,force:true}) }
})

test('a repeat build keeps identical files and restores changed bytes even at equal sizes',async()=>{
  const dir=await mkdtemp(join(tmpdir(),'aq-repeat-'))
  try {
    const files={'index.html':'潮','assets/item.glb':Uint8Array.of(0,255,17)}
    const html=join(dir,'index.html'),mesh=join(dir,'assets/item.glb')
    await emit(dir,files)
    const mark=async()=>{
      await utimes(html,12000,12000)
      await utimes(mesh,12000,12000)
    }
    await mark()
    await emit(dir,files)
    for(const f of [html,mesh]) assert.equal((await stat(f)).mtimeMs,12000000)
    await writeFile(html,'波')
    await writeFile(mesh,Uint8Array.of(0,254,17))
    await mark()
    await emit(dir,files)
    assert.equal(await readFile(html,'utf8'),files['index.html'])
    assert.deepEqual(await readFile(mesh),Buffer.from(files['assets/item.glb']))
    await link(html,join(dir,'extra.html'))
    await assert.rejects(emit(dir,files),/Only regular files/)
  } finally { await rm(dir,{recursive:true,force:true}) }
})
