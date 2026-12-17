import { FILE_LIMIT, checkImage, header, note, readArchive, readSession, rekey, sample, unique } from './validate.ts'
import type { Session } from './session.ts'

type Photos=(id:string)=>Promise<string>
const noteWidth=64, readingWidth=8192
const start='{"world":'
const notes='"observations":['
const readings='],"samples":['
const pictures=']},"photos":{'
const end='}}'

// Every download is ordinary JSON. Line boundaries let a reader handle
// an extensive dive without ever creating a second album-sized string.
function pages(values:unknown[],width:number) {
  const lines:Blob[]=[]
  for(let i=0;i<values.length;i+=width) {
    const page=JSON.stringify(values.slice(i,i+width)).slice(1,-1)
    lines.push(new Blob([i?',':'',page,'\n']))
  }
  return lines
}

export async function backup(source:Session,photo:Photos) {
  // Freeze all mutable fields before the first read from IndexedDB.
  const {observations,samples,...session}=source
  const head=JSON.stringify(session).slice(0,-1)
  const parts:BlobPart[]=[start,'\n',head,',\n',notes,'\n',...pages(observations,noteWidth),
    readings,'\n',...pages(samples,readingWidth),pictures,'\n']
  const ids=new Set<string>()
  for(const n of observations) if(n.photo) ids.add(n.photo)
  let separator=''
  for(const id of ids) {
    const image=checkImage(await photo(id))
    parts.push(new Blob([separator,JSON.stringify(id),':"',image,'"\n']))
    separator=','
  }
  parts.push(end)
  return new Blob(parts,{type:'application/json'})
}

function invalid():never { throw new Error('invalid') }

// Split UTF-8 without breaking a code point. Keep only one field plus
// the current block in the decoder, even for compact legacy albums.
async function* fields(blob:Blob,legacy:boolean) {
  const step=1024*1024
  const decoder=new TextDecoder('utf-8',{fatal:true})
  let sep=legacy?',"photos":{':'\n'
  let rest=''
  for(let at=0;at<blob.size;at+=step) {
    const bytes=await blob.slice(at,at+step).arrayBuffer()
    const piece=decoder.decode(bytes,{stream:at+step<blob.size})
    const from=Math.max(0,rest.length-sep.length+1)
    rest+=piece
    for(let i=rest.indexOf(sep,from);i>=0;i=rest.indexOf(sep)) {
      if(i>FILE_LIMIT) invalid()
      const between=sep==='","'
      yield rest.slice(0,i+Number(between))
      rest=rest.slice(i+sep.length-Number(between))
      if(legacy) sep='","'
    }
    if(rest.length>FILE_LIMIT) invalid()
  }
  if(rest) yield rest
}

function strip(line:string,first:boolean) {
  if(!line || line.startsWith(',')===first) invalid()
  return first?line:line.slice(1)
}

type Next=()=>Promise<string>

// Parse, validate and append one writer page at a time. In particular
// never build a second complete array of raw chart readings.
async function collect<T>(next:Next,stop:string,width:number,values:T[],parse:(v:unknown)=>T) {
  for(let line=await next();line!==stop;line=await next()) {
    const batch=JSON.parse('['+strip(line,!values.length)+']')
    if(!Array.isArray(batch) || !batch.length || batch.length>width) invalid()
    for(const item of batch) values.push(parse(item))
  }
}

async function pageWorld(next:Next,edition:number) {
  if(await next()!==start) invalid()
  const top=await next()
  if(!top.startsWith('{') || !top.endsWith(',') || await next()!==notes) invalid()
  const raw=JSON.parse(top.slice(0,-1)+'}')
  if(Object.hasOwn(raw,'observations') || Object.hasOwn(raw,'samples')) invalid()
  const world=header(raw,edition)
  await collect(next,readings,noteWidth,world.observations,note)
  unique(world.observations)
  await collect(next,pictures,readingWidth,world.samples,sample)
  return world
}

function oldWorld(header:string) {
  if(!header.startsWith(start+'{') || !header.endsWith('}')) invalid()
  return JSON.parse(header.slice(start.length))
}

// Only the exact two exporter layouts get the paged path. Blob-backed
// photos let IndexedDB commit the import atomically without retaining
// a whole album of decoded strings in JavaScript.
export async function readPages(blob:Blob,edition:number,legacy=false,large?:()=>boolean) {
  const input=fields(blob,legacy)
  const next=async()=>{
    const {value,done}=await input.next()
    if(done) invalid()
    return value
  }
  // Keep the compact-reader threshold as a warning for unusually
  // large decoded metadata. Photo bytes stay blob-backed throughout.
  let remaining=FILE_LIMIT
  const metadata=async()=>{
    const line=await next()
    remaining-=line.length
    if(remaining<0) {
      if(!large?.()) throw new Error('large')
      remaining=Infinity
    }
    return line
  }
  const source=legacy?readSession(oldWorld(await next()),edition):await pageWorld(metadata,edition)
  const {world,copies}=rekey(source)
  const photos:Record<string,Blob>={}
  let first=true
  while(copies.size) {
    const line=await next()
    const item=legacy?line:strip(line,first)
    if(!/^"[a-f0-9]{32}":"/.test(item)) invalid()
    const id=item.slice(1,33),key=copies.get(id)
    if(!key) invalid()
    copies.delete(id)
    const suffix=legacy&&!copies.size?'"'+end:'"'
    if(!item.endsWith(suffix)) invalid()
    photos[key]=new Blob([checkImage(item.slice(36,-suffix.length))])
    first=false
  }
  if((!legacy || first) && await next()!==end) invalid()
  if(!(await input.next()).done) invalid()
  return {world,photos}
}

export async function importFile(blob:Blob,edition:number,large?:()=>boolean) {
  const prefix=await blob.slice(0,start.length+1).text()
  if(prefix===start+'\n') return readPages(blob,edition,false,large)
  if(blob.size<=FILE_LIMIT) return readArchive(await blob.text(),edition)
  return readPages(blob,edition,prefix===start+'{',large)
}
