import { build, transform } from 'esbuild'
import { mkdir, readFile, writeFile, readdir, lstat } from 'node:fs/promises'
import { resolve, join } from 'node:path'
import { fileURLToPath } from 'node:url'

const source = fileURLToPath(new URL('../src/',import.meta.url))

async function bundle(entry,define = {}) {
  const result = await build({entryPoints:[resolve(entry)],bundle:true,write:false,
    format:'iife',platform:'browser',target:'es2022',charset:'utf8',minify:true,
    sourcemap:false,legalComments:'none',metafile:true,logLevel:'silent',define})
  return {code:result.outputFiles[0].text,inputs:Object.keys(result.metafile.inputs).map(p=>resolve(p))}
}

export async function compile(entry,worker) {
  const thread = await bundle(worker)
  const main = await bundle(entry,{WORKER_CODE:JSON.stringify(thread.code)})
  const css = (await Promise.all(['ocean.css','ui/panels.css'].map(p=>readFile(join(source,p),'utf8')))).join('\n')
  const style = await transform(css,{loader:'css',minify:true,legalComments:'none',target:'es2022'})
  const html = await readFile(join(source,'index.html'),'utf8')
  return { files:{'app.js':main.code,'index.html':html,'ocean.css':style.code},
    inputs:[...new Set([...thread.inputs,...main.inputs])] }
}

// Refuse stray files and symlinks instead of cleaning a possibly unrelated directory.
export async function emit(dir,files) {
  await mkdir(dir,{recursive:true})
  if(!(await lstat(dir)).isDirectory()) throw new Error('Check distribution directory')
  for(const path of await readdir(dir)) {
    const stat = await lstat(join(dir,path))
    if (!Object.hasOwn(files,path) || !stat.isFile() || stat.nlink!==1)
      throw new Error('Check distribution files')
  }
  for (const [path,data] of Object.entries(files)) await writeFile(join(dir,path),data)
}
