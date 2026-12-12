import { resolve } from 'node:path'
import { compile, emit } from './site.mjs'

const result = await compile('src/main.ts','src/worker.ts')
await emit(resolve('dist'),result.files)
console.log('Aqunopia · dist/index.html')
