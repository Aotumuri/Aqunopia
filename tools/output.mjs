import { lstat, mkdir, readdir, readFile, writeFile } from 'node:fs/promises'
import { dirname, extname, join } from 'node:path'

const types = new Map(Object.entries({
  '.html':'text/html', '.js':'text/javascript', '.css':'text/css', '.txt':'text/plain',
  '.webmanifest':'application/manifest+json', '.wasm':'application/wasm',
  '.glb':'model/gltf-binary', '.bin':'application/octet-stream', '.ktx2':'image/ktx2',
  '.webp':'image/webp', '.avif':'image/avif', '.jpg':'image/jpeg', '.png':'image/png',
  '.ogg':'audio/ogg', '.mp3':'audio/mpeg', '.woff2':'font/woff2',
}))

function safe(path) {
  return path.split('/').every(part=>/^[a-zA-Z0-9_-][a-zA-Z0-9_.-]*$/.test(part))
}

export function mime(path) {
  const type=types.get(extname(path))
  if(!safe(path) || !type) throw new Error('Unexpected distribution path or format')
  return type.startsWith('text/') ? type+'; charset=utf-8' : type
}

// The build declares every output. Only inspect existing files, never remove
// unrecognized data. Reject directory links and hard links at every depth.
export async function inventory(root) {
  const found=new Map()
  if(!(await lstat(root)).isDirectory()) throw new Error('Check distribution directory')
  async function visit(prefix) {
    for(const name of await readdir(join(root,prefix))) {
      const key=prefix+name
      if(!safe(key)) throw new Error('Check distribution path')
      const info=await lstat(join(root,key))
      if(info.isDirectory()) await visit(key+'/')
      else if(info.isFile() && info.nlink===1) found.set(key,mime(key))
      else throw new Error('Only regular files may be shipped')
    }
  }
  await visit('')
  return found
}

export async function emit(dir,files) {
  const keys=Object.keys(files)
  const folded=new Set()
  for(const key of keys) {
    mime(key)
    if(folded.has(key.toLowerCase())) throw new Error('Duplicate output')
    folded.add(key.toLowerCase())
  }
  await mkdir(dir,{recursive:true})
  const old=await inventory(dir)
  for(const path of old.keys()) if(!Object.hasOwn(files,path)) throw new Error('Check distribution manifest')
  for(const [path,data] of Object.entries(files)) {
    const target=join(dir,path)
    if(old.has(path)) {
      // Repeated views often change only the entry script. Verify the
      // actual content even when size and time agree with the last run.
      const bytes=typeof data==='string'?Buffer.from(data):data
      if((await readFile(target)).equals(bytes)) continue
    } else await mkdir(dirname(target),{recursive:true})
    await writeFile(target,data)
  }
}
