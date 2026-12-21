import type { Vec } from '../core/math.ts'
import type { Light } from '../render/lights.ts'
import type { Anchorage, CanopyLimit } from '../world/garden.ts'
import type { Habitat } from '../world/ocean.ts'
import type { Renderer } from '../render/renderer.ts'
import type { Batches } from '../render/batches.ts'
import type { Session } from '../state/session.ts'
import type { ShapeField } from '../world/baker.ts'
import type { WaterSpace } from '../world/solids.ts'
import type { Subject } from './survey.ts'

export interface FieldContext {
  session: Session
  sea: WaterSpace
  seed: number
  renderer: Renderer
}

export interface SoundPoint { p: Vec, pitch: number, gain: number, cycle: number }

export interface Layer {
  update(): void
  draw(batches: Batches): void
  occupied(p: Vec): boolean
  canopyLimit?: CanopyLimit
  anchorage?: Anchorage
  observe(): Subject[]
  flow(p: Vec): Vec
  sounds(): SoundPoint[]
  lights?(): Light[]
  water?(p:Vec,background:Habitat): Habitat
  available(): boolean
  interact(): { position?: Vec, suspend?: boolean }
  dispose(): void
}

export interface Composition {
  edition: number
  shape?: ShapeField
  layer?: (c: FieldContext) => Layer
}
