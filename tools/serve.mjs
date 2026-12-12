import { createServer } from 'node:http'
import { lstat, readFile } from 'node:fs/promises'
import { resolve } from 'node:path'

import { inventory } from './output.mjs'

const port = Number(process.env.PORT || 4173)
const site = resolve('dist')
const files=await inventory(site)
if(!files.has('index.html')) throw new Error('Build the site first')
createServer(async (req,res)=>{
  try {
    const url = new URL(req.url,'http://127.0.0.1')
    const path = url.pathname==='/' ? 'index.html' : url.pathname.slice(1)
    if (!files.has(path) || !['HEAD','GET'].includes(req.method)) throw new Error()
    const file = resolve(site,path)
    let cursor=site
    for(const part of path.split('/').slice(0,-1)) {
      cursor=resolve(cursor,part)
      if(!(await lstat(cursor)).isDirectory()) throw new Error()
    }
    const info=await lstat(file)
    if (!info.isFile() || info.nlink!==1) throw new Error()
    const body = await readFile(file)
    res.writeHead(200,{'Content-Type':files.get(path),
      'Cache-Control':'no-cache','X-Content-Type-Options':'nosniff','Referrer-Policy':'no-referrer'})
    res.end(req.method==='HEAD' ? undefined : body)
  } catch { res.writeHead(404).end() }
}).listen(port,'127.0.0.1',()=>console.log('Aqunopia · http://127.0.0.1:'+port))
