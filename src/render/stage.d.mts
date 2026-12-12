import type { Geometry } from '../geometry/mesh.ts'
import type { Vec } from '../core/math.ts'
import type { BufferMesh } from './gl.ts'
import type { Frame, Renderer } from './renderer.ts'

export class Stage {
  constructor(canvas: HTMLCanvasElement)
  readonly gl: WebGL2RenderingContext
  readonly bytes: number
  buffer(data: Geometry, instanced: boolean): BufferMesh
  begin(view: Renderer, frame: Frame, width: number, height: number): void
  draw(model: BufferMesh, offset: Vec): void
  batch(model: BufferMesh, items: Float32Array, count: number): void
  end(): {calls: number, triangles: number}
  dispose(): void
}
