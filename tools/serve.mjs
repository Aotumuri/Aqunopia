import { createServer } from 'node:http'
import { lstat, readFile } from 'node:fs/promises'
import { resolve } from 'node:path'

const files = new Map([['/index.html','text/html'],['/app.js','text/javascript'],['/ocean.css','text/css']])
const port = Number(process.env.PORT || 4173)
const site = resolve('dist')
if (!(await lstat(site)).isDirectory()) throw new Error('Build the site first')
createServer(async (req,res)=>{
  try {
    const url = new URL(req.url,'http://127.0.0.1')
    const path = url.pathname==='/' ? '/index.html' : url.pathname
    if (!files.has(path) || !['HEAD','GET'].includes(req.method)) throw new Error()
    const file = site + path
    if (!(await lstat(file)).isFile()) throw new Error()
    const body = await readFile(file)
    res.writeHead(200,{'Content-Type':files.get(path)+'; charset=utf-8',
      'Cache-Control':'no-cache','X-Content-Type-Options':'nosniff','Referrer-Policy':'no-referrer'})
    res.end(req.method==='HEAD' ? undefined : body)
  } catch { res.writeHead(404).end() }
}).listen(port,'127.0.0.1',()=>console.log('Aqunopia · http://127.0.0.1:'+port))
