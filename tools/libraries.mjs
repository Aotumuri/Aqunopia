import { createHash } from 'node:crypto'
import { lstatSync, readFileSync, realpathSync } from 'node:fs'
import { join } from 'node:path'
import { fileURLToPath } from 'node:url'

const root = fileURLToPath(new URL('../', import.meta.url))
const pins = new Map([
  ['vendor/three/build/three.core.min.js','70c40977daa0f6e1e312c6b58e9bfe49cb5a87a4'],
  ['vendor/three/build/three.module.min.js','20d3c112761a519c7780a5ccc9f72a40937fa83b'],
  ['vendor/three/examples/jsm/loaders/GLTFLoader.js','38f8c14fb500631f01d39cd54c202eefddcf0987'],
  ['vendor/three/examples/jsm/utils/BufferGeometryUtils.js','c84dc7b2bbc99849373e17a6efae609e326f9536'],
  ['vendor/meshopt_encoder.module.js','9ea6e18cd3ad0cca013a13ac7a603f0d196ad65a'],
  ['vendor/meshopt_decoder.module.js','a7ecf4bb33213ab408aec6edd0a1f810012ecf74'],
  ['licenses/three-r180.txt','cf781430404b0ae0ba7d8dea3457a3515dd7c9b9'],
  ['licenses/meshoptimizer-0.24.txt','a5c3b1ccca7bbe958d17644bde2ec1fc6f14c19d'],
].map(([key,hash])=>[join(root,key),hash]))

export const aliases = {
  three:join(root,'vendor/three/build/three.module.min.js'),
  loader:join(root,'vendor/three/examples/jsm/loaders/GLTFLoader.js'),
  meshopt:join(root,'vendor/meshopt_decoder.module.js'),
}

export function approved(file) {
  return pins.has(file) && file.endsWith('.js') && !file.endsWith('/meshopt_encoder.module.js')
}

// Match the exact Git blob IDs of the reviewed upstream releases, including
// their notices. A local modification needs a fresh review.
export function verifyLibraries() {
  const notices=[]
  for(const [path,pin] of pins) {
    if(!lstatSync(path).isFile() || realpathSync(path)!==path) throw new Error('Linked library')
    const data=readFileSync(path)
    const oid=createHash('sha1').update('blob '+data.byteLength+'\0').update(data).digest('hex')
    if(oid!==pin) throw new Error('Library mismatch in '+path)
    if(path.endsWith('.txt')) notices.push(data.toString('utf8'))
  }
  return notices.join('\n')
}
