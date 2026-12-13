import { oceanBed, type Contour, type Bed } from './ocean.ts'
import { floes } from './pack.ts'
import type { Geometry } from '../geometry/mesh.ts'
import { terrain, type Terrain } from './terrain.ts'

export type ShapeField = (seed: number, bed: Bed) => Contour
export interface TileRequest { x: number, z: number, lod: number, key: string, surface?:boolean }
export interface Result extends TileRequest { data: Terrain, ice?:Geometry, ms: number }

export function generate(seed: number, bed: Bed, job: TileRequest): Result {
  const before = performance.now()
  const data = terrain(seed,bed,job.x,job.z,job.lod)
  const ice=job.surface?floes(seed,job.x,job.z,job.lod):undefined
  return { ...job,data,ice,ms:performance.now()-before }
}

export function serve(shape?: ShapeField) {
  let bed: Bed, seed: number
  self.onmessage = ({data}: MessageEvent<number | TileRequest>) => {
    if (typeof data === 'number') {
      seed = data
      bed = oceanBed(seed,shape?.(seed,oceanBed(seed)))
      return
    }
    const result = generate(seed,bed,data)
    const transfer=[result.data.vertices.buffer,result.data.indices.buffer]
    if(result.ice) transfer.push(result.ice.vertices.buffer,result.ice.indices.buffer)
    postMessage(result,{transfer})
  }
}
