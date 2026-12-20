import { resources } from './assets.mjs'
import { aliases, verifyLibraries } from './libraries.mjs'
import { build, transform } from 'esbuild'
import { readFile } from 'node:fs/promises'
import { resolve, join } from 'node:path'
import { fileURLToPath } from 'node:url'

const source = fileURLToPath(new URL('../src/',import.meta.url))

async function bundle(entry,define = {}) {
  const result = await build({entryPoints:[resolve(entry)],bundle:true,write:false,
    format:'iife',platform:'browser',target:'es2022',charset:'utf8',minify:true,alias:aliases,
    sourcemap:false,legalComments:'none',metafile:true,logLevel:'silent',define})
  return {code:result.outputFiles[0].text,inputs:Object.keys(result.metafile.inputs).map(p=>resolve(p))}
}

export async function compile(entry,worker,options={}) {
  const {files,urls} = await resources(options)
  const notices = verifyLibraries()
  const thread = await bundle(worker)
  const main = await bundle(entry,{WORKER_CODE:JSON.stringify(thread.code),MODEL_JSON:JSON.stringify(JSON.stringify(urls))})
  const css = (await Promise.all(['ocean.css','ui/instruments.css','ui/tool-ring.css',
    'ui/sheet.css','ui/panels.css','ui/controls.css','ui/calibration.css','ui/voyage.css','ui/chart.css','ui/journal.css'].map(p=>readFile(join(source,p),'utf8')))).join('\n')
  const style = await transform(css,{loader:'css',minify:true,legalComments:'none',target:'es2022'})
  const html = await readFile(join(source,'index.html'),'utf8')
  return { files:{'app.js':main.code,'index.html':html,'ocean.css':style.code,'licenses.txt':notices,...files},
    deferred:new Set(['licenses.txt',...Object.keys(files)]),
    inputs:[...new Set([...thread.inputs,...main.inputs])] }
}

export { emit } from './output.mjs'
