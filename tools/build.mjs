import { resolve } from 'node:path'
import { compile, emit } from './site.mjs'

const web=process.argv.includes('--web')
const output=web?'dist-web':'dist'
const result = await compile('src/main.ts','src/worker.ts',{web})
await emit(resolve(output),result.files)
console.log('Aqunopia · '+output+'/index.html')
