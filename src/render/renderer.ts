import { cross, dot, look, sub, vec, type Vec } from '../core/math.ts'
import type { Habitat } from '../world/ocean.ts'
import type { Light } from './lights.ts'
import type { BufferMesh } from './gl.ts'
import { Stage } from './stage.mjs'
import type { Quality } from './quality.ts'
import type { Geometry } from '../geometry/mesh.ts'

export interface Frame {
  eye: Vec
  yaw: number
  pitch: number
  fov: number
  time: number
  lamp: boolean
  water: Habitat
  quality: Quality
  force: number
  lights?: Light[]
}

export class Renderer {
  canvas: HTMLCanvasElement
  gl: WebGL2RenderingContext
  private stage: Stage
  forward = vec()
  right = vec()
  up = vec()
  sx = 1
  sy = 1
  eye = vec()
  reach = 0
  calls = 0
  triangles = 0
  get assets() { return this.stage.library }
  get gpuBytes() { return this.stage.bytes+this.assets.meshBytes+this.assets.textureBytes }
  maxSide: number

  constructor(canvas: HTMLCanvasElement) {
    this.stage = new Stage(canvas)
    const gl = this.stage.gl
    this.canvas = canvas
    this.gl = gl
    this.maxSide=Math.min(gl.getParameter(gl.MAX_TEXTURE_SIZE),gl.getParameter(gl.MAX_RENDERBUFFER_SIZE),
      ...gl.getParameter(gl.MAX_VIEWPORT_DIMS))
  }

  mesh(data: Geometry, instanced = false) {
    return this.stage.buffer(data,instanced)
  }

  visible(p: Vec, radius: number) {
    const v = sub(p,this.eye)
    const z = dot(v,this.forward)
    return z > -radius && z < this.reach+radius &&
      Math.abs(dot(v,this.right)) < z*this.sx + radius*Math.sqrt(1+this.sx*this.sx) &&
      Math.abs(dot(v,this.up)) < z*this.sy + radius*Math.sqrt(1+this.sy*this.sy)
  }

  begin(f: Frame) {
    const px = Math.min(f.quality.ratio,window.devicePixelRatio || 1,
      this.maxSide/Math.max(1,innerWidth,innerHeight), Math.sqrt(8_400_000/Math.max(1,innerWidth*innerHeight)))
    const width = Math.max(1,Math.floor(window.innerWidth*px))
    const height = Math.max(1,Math.floor(window.innerHeight*px))
    this.sy = Math.tan(f.fov*Math.PI/360)
    this.sx = this.sy * width/height
    this.forward = look(f.yaw,f.pitch)
    this.right = look(f.yaw+Math.PI/2)
    this.up = cross(this.right,this.forward)
    this.eye = f.eye
    this.reach = f.quality.reach
    this.stage.begin(this,f,width,height)
  }

  draw(model: BufferMesh, origin: Vec) {
    this.stage.draw(model,sub(origin,this.eye))
  }

  batch(model: BufferMesh, items: Float32Array, count: number) {
    if(count) this.stage.batch(model,items,count)
  }

  place(id: number, origin: Vec, yaw: number, roll=0, size=1) {
    return this.stage.place(id,sub(origin,this.eye),yaw,roll,size)
  }

  end() {
    const {calls,triangles}=this.stage.end()
    this.calls=calls
    this.triangles=triangles
  }

  dispose() { this.stage.dispose() }
}
