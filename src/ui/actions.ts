import type { Dive } from '../explore/dive.ts'
import type { Quality } from '../render/quality.ts'
import type { Options, Session } from '../state/session.ts'
import type { Album } from '../state/validate.ts'
import type { Shelf } from '../state/store.ts'
import type { Exposure } from './sequence.ts'
import type { Label,Translate } from './text.ts'

export type Action = 'worlds'|'auto'|'lamp'|'map'|'book'|'photo'|'record'|'mute'|'settings'|
  'keys'|'hide'|'pause'|'fullscreen'|'faster'|'slower'|'use'

export interface Host {
  dive: Dive
  options: Options
  shelf: Shelf
  tr: Translate
  paused: boolean
  action: (key: Action)=>void
  switchWorld: (world: Session, images?: Album)=>Promise<void>
  save: ()=>Promise<boolean>
  tell: (key: Label)=>void
  quality: ()=>Quality
  configure: (option:keyof Options)=>void
  signal: (seq:Exposure|null)=>void
}
