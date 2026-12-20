import { vec, type Vec } from '../core/math.ts'
import { GENERATION, OFFICIAL } from '../world/ocean.ts'
import type { Stock } from '../life/habitats.ts'
import type { Preferences } from '../render/quality.ts'

export interface Pose {
  p: Vec
  yaw: number
  pitch: number
  speed: number
  lamp: boolean
}

export type Reading = [number,number,number,number]
export interface Entry {
  id: string
  subject: string
  alias: string
  text: string
  time: number
  p: Vec
  photo?: string
  star: boolean
}

export interface Session {
  id: string
  format: number
  version: number
  edition: number
  seed: string
  time: number
  pose: Pose
  target: Vec | null
  observations: Entry[]
  samples: Reading[]
  alterations: Record<string,number>
  stock: Stock
}

export interface Options extends Preferences {
  language: 'ja' | 'en'
  fov: number
  sensitivity: number
  speed: number
  gentle: boolean
  volume: number
  sound: boolean
  water: boolean
  voices: boolean
  score: boolean
  effects: boolean
  cues: boolean
}

export function settings(language: string): Options {
  return { language:language.startsWith('ja')?'ja':'en', tier:'auto', tuning:{},
    fov:66, sensitivity:1, speed:1, gentle:false,
    volume:.37,sound:false,water:true,voices:true,score:true,effects:true,cues:true }
}

export function identifier() {
  return Array.from(crypto.getRandomValues(new Uint32Array(4)),x=>x.toString(16).padStart(8,'0')).join('')
}

export function fresh(edition: number, seed = OFFICIAL): Session {
  const name = seed.trim().normalize('NFC') || OFFICIAL
  if (name.length>96 || /[\x00-\x1f]/.test(name)) throw new Error('seed')
  return {id:identifier(),format:1,version:GENERATION,edition,seed:name,time:0,
    pose:{p:vec(0,-5.7,0),yaw:0,pitch:-.085,speed:3.6,lamp:false}, target:null,
    observations:[], samples:[], alterations:{}, stock:{}}
}
