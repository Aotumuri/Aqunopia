import type { Geometry } from '../geometry/mesh.ts'
import type { Vec } from '../core/math.ts'
import type { BufferMesh } from './gl.ts'
import type { Frame, Renderer } from './renderer.ts'

export interface Stroke {
  beat: number
  effort: number
  bank: number
  breath: number
  mark?: number
  detail?: number
  presence?: number
}

export interface ModelPose {
  readonly id: number
  joint(index:number,roll?:number,x?:number,y?:number,z?:number,pitch?:number): boolean
}

export class Stage {
  constructor(canvas: HTMLCanvasElement)
  readonly gl: WebGL2RenderingContext
  readonly light: Vec
  inBeam(x:number,y:number,z:number,r:number): boolean
  readonly sunlit: boolean
  readonly beam: Vec & {w:number}
  readonly bytes: number
  readonly crownBytes: number
  readonly plumeBytes: number
  readonly shadowBytes: { sun:number, fixture:number, inspection:number }
  readonly raster: { samples:number, resolved:number, multisample:number, contact:number, scattering:number, columns:number }
  readonly library: {
    readonly meshBytes: number, readonly textureBytes: number, readonly loadedBytes: number
    readonly crust: { readonly bytes:number, rise():number, geometry(id:number):Geometry|undefined }
    readonly outlines: { readonly bytes:number, request():Promise<void>|undefined, prepare():Promise<void> }
    readonly volume: { readonly bytes: number, readonly generation: number }
    readonly images: { readonly bytes: number, readonly transferred: number }
    anticipate(base:60|70|300):Promise<void>|undefined
    fronds(stage:Stage): Array<{offset:Vec,family:60|70|300}>
    shelf(cold:number,depth:number,clearance:number,detail:boolean):void
    readonly shore: { readonly bytes: number, readonly transferred: number }
    readonly platelets: { readonly bytes: number, readonly transferred: number }
    readonly coast: { readonly bytes: number, readonly transferred: number }
    readonly sediment: { readonly bytes: number, readonly transferred: number }
    readonly minerals: { readonly bytes: number, readonly transferred: number }
    readonly surfaces: { readonly bytes: number, readonly transferred: number }
    readonly pending: number, readonly requests: number, readonly failures: number
    readonly school: ReadonlyArray<{id:number}>
    readonly instances: ReadonlyArray<{id:number}>
    releaseProxy(id:number): void
    instance(id:number,offset:Vec,yaw:number,scale:number,tint:readonly number[],kind?:'rigid'|'tissue'|'flow',pitch?:number,shadowOnly?:boolean): boolean
    bush(id:number,cut:number,offset:Vec,yaw:number,scale:number,tint:readonly number[],pitch:number,hidden?:boolean):boolean
    vase(id:number,cut:number,offset:Vec,yaw:number,scale:number,tint:readonly number[],pitch:number,hidden?:boolean):boolean
    thicket(id:number,cut:number,offset:Vec,yaw:number,scale:number,tint:readonly number[],pitch:number):boolean
    mantle(id:number,cut:number,offset:Vec,yaw:number,scale:number,tint:readonly number[],pitch:number):boolean
    plate(id:number,cut:number,offset:Vec,yaw:number,scale:number,tint:readonly number[],pitch:number):boolean
    outcrop(id:number,cut:number,offset:Vec,yaw:number,scale:number,tint:readonly number[],pitch?:number):boolean
    budding(id:number,cut:number,offset:Vec,yaw:number,scale:number,tint:readonly number[],sway?:boolean,pitch?:number):boolean
    plant(id:number,offset:Vec,yaw:number,scale:number,tint:readonly number[],sway?:boolean,host?:object,shoot?:number): boolean
    floe(model:BufferMesh,offset:Vec,visible:boolean):void
    readonly populations: ReadonlyMap<number,number>
    reset(): void
  }
  swim(id:number,offset:Vec,yaw:number,pitch:number,scale:number,motion:Stroke): boolean|'pending'
  place(id: number, offset: Vec, yaw: number, roll: number, scale: number): ModelPose | undefined
  burrow(p:Vec,size:number):void
  buffer(data: Geometry, instanced: boolean): BufferMesh
  begin(view: Renderer, frame: Frame, width: number, height: number): void
  draw(model: BufferMesh, offset: Vec, center: Vec, radius: number): void
  batch(model: BufferMesh, items: Float32Array, count: number, casters: number): void
  plume(p:Vec,radius:number,height:number,flow:Vec,phase:number,mass:number,fade:number,time:number):void
  lift(offset:Vec,phase:number,force:number): void
  end(): {calls: number, triangles: number}
  dispose(): void
}
