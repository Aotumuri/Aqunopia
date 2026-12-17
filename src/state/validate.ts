import { MAX_COORD, GENERATION, SIGHT_RANGE } from '../world/ocean.ts'
import { PI, vec, type Vec } from '../core/math.ts'
import { identifier, type Entry, type Reading, type Session } from './session.ts'

export const FILE_LIMIT = 128 * 1024 * 1024
const maxTime = 1e10
const idFormat = /^[a-f0-9]{32}$/
const word = /^[a-zA-Z0-9_-]{1,48}$/
const change = /^[a-zA-Z0-9.,#_-]{1,96}$/

function fail(): never { throw new Error('invalid') }
function record(value: unknown) {
  if (typeof value!=='object' || !value || Array.isArray(value)) fail()
  return value as Record<string,unknown>
}
function number(v: unknown, lo: number, hi: number) {
  if (typeof v!=='number' || !Number.isFinite(v) || v<lo || v>hi) fail()
  return v
}
function text(v: unknown, max: number, pattern?: RegExp) {
  if (typeof v!=='string' || v.length>max || (pattern && !pattern.test(v))) fail()
  return v
}
function bool(v: unknown) {
  if (typeof v!=='boolean') fail()
  return v
}
// Targets, chart hits and subjects can be visible beyond the last
// navigable metre. Keep their measured positions, including on import.
export function location(value: unknown,limit=MAX_COORD+SIGHT_RANGE): Vec {
  const {x,y,z} = record(value)
  return vec(number(x,-limit,limit),number(y,-8192,1),number(z,-limit,limit))
}
function list<T>(value: unknown, parse: (item: unknown) => T) {
  if (!Array.isArray(value)) fail()
  return value.map(parse)
}
function deltas(value: unknown) {
  const source=record(value),result:Record<string,number>={}
  for(const k of Object.keys(source)) {
    if (!change.test(k) || Object.hasOwn(Object.prototype,k)) fail()
    result[k]=number(source[k],-MAX_COORD,MAX_COORD)
  }
  return result
}
export function note(value: unknown): Entry {
  const n = record(value)
  return { id:text(n.id,32,idFormat),subject:text(n.subject,48,word),
    alias:text(n.alias,96),text:text(n.text,8000), time:number(n.time,0,maxTime),
    p:location(n.p),photo:n.photo===undefined ? undefined : text(n.photo,32,idFormat),star:bool(n.star) }
}
export function sample(value: unknown): Reading {
  if (!Array.isArray(value) || value.length!==4) fail()
  const p = location({x:value[0],y:value[1],z:value[2]})
  const kind = number(value[3],0,3)
  if (!Number.isInteger(kind)) fail()
  return [p.x,p.y,p.z,kind]
}

export function header(value: unknown, edition: number): Session {
  const w = record(value), a = record(w.pose)
  if (w.version!==GENERATION || w.format!==1 || w.edition!==edition) throw new Error('version')
  const seed = text(w.seed,96)
  if (!seed || seed.trim()!==seed || /[\x00-\x1f]/.test(seed)) fail()
  return { id:text(w.id,32,idFormat),format:1,version:GENERATION,edition,seed,time:number(w.time,0,maxTime),
    pose:{ p:location(a.p,MAX_COORD), yaw:number(a.yaw,-1e8,1e8), pitch:number(a.pitch,-PI/2,PI/2),
      speed:number(a.speed,.35,18),lamp:bool(a.lamp) },
    observations:[], samples:[],
    alterations:deltas(w.alterations),stock:deltas(w.stock), target:w.target===null?null:location(w.target) }
}

export function unique(notes:Entry[]) {
  const ids=new Set<string>()
  for(const {id} of notes) {
    if(ids.has(id)) fail()
    ids.add(id)
  }
}

// Live slots and imported records share field validation. Never
// invalidate an entire existing dive when one more note is added.
export function readSession(value:unknown,edition:number) {
  const w=record(value),world=header(w,edition)
  world.observations=list(w.observations,note)
  unique(world.observations)
  world.samples=list(w.samples,sample)
  return world
}

export type Picture=string|Blob
export type Album=Record<string,Picture>

export function checkImage(value:unknown) {
  const image=text(value,8*1024*1024)
  if (!/^data:image\/(?:png|jpeg|webp);base64,[A-Za-z0-9+/]+={0,2}$/.test(image)) fail()
  return image
}

// Imported data must be independent of the original slot. Reuse one
// fresh key for every reference to the same image within the copy.
export function rekey(world:Session) {
  const copies=new Map<string,string>()
  for(const n of world.observations) if(n.photo) {
    const key=copies.get(n.photo)??identifier()
    copies.set(n.photo,key)
    n.photo=key
  }
  world.id=identifier()
  return {world,copies}
}

export function readArchive(raw:string,edition:number) {
  if(raw.length>FILE_LIMIT) fail()
  const data=record(JSON.parse(raw))
  const {world,copies}=rekey(readSession(data.world,edition))
  const source=record(data.photos),photos:Record<string,string>={}
  for(const [id,key] of copies) photos[key]=checkImage(source[id])
  return {world,photos}
}

// Only the contents of one exported observation. The journal,
// visited cells and simulation state of a recipient stay private.
export async function sharedObservation(file:Blob) {
  // The exported form contains one 8 MiB data URL at most. An 8000
  // character note still fits when each character is JSON escaped.
  if(file.size>8*1024*1024+64*1024) fail()
  const data=record(JSON.parse(await file.text()))
  if(data.version!==GENERATION) throw new Error('version')
  const seed=text(data.seed,96)
  if(!seed || seed.trim()!==seed || seed.normalize('NFC')!==seed || /[\x00-\x1f]/.test(seed)) fail()
  const entry=note(data.entry)
  const photo=entry.photo?checkImage(data.photo):undefined
  if(!entry.photo && data.photo!==undefined) fail()
  return {seed,entry,photo}
}
