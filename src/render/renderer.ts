import { cross, dot, look, sub, vec, type Vec } from '../core/math.ts'
import { cell } from '../core/random.ts'
import { iceVisible } from './horizon.ts'
import { seaLevel, type Habitat } from '../world/ocean.ts'
import type { WaterMass } from '../world/water-mass.ts'
import type { Light } from './lights.ts'
import type { BufferMesh } from './gl.ts'
import { Stage, type Stroke } from './stage.mjs'
import type { Quality } from './quality.ts'
import type { Geometry } from '../geometry/mesh.ts'

export interface Frame {
  seed: number
  travel?: Vec
  eye: Vec
  yaw: number
  pitch: number
  fov: number
  time: number
  lamp: boolean
  water: Habitat
  quality: Quality
  canopy?: number
  mass?: WaterMass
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
  private level=0
  reach = 0
  shaded = false
  calls = 0
  triangles = 0
  fronds() { return this.assets.fronds(this.stage) }
  get assets() { return this.stage.library }
  // Nominal main color/depth attachments. Keep this separate from mesh
  // lifetime counters and driver/compositor memory.
  get shadowBytes() { return this.stage.shadowBytes }
  get raster() { return this.stage.raster }
  get crownBytes() { return this.stage.crownBytes }
  get gpuBytes() { return this.stage.bytes+this.stage.plumeBytes+this.assets.meshBytes+this.assets.textureBytes }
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

  plume(p:Vec,radius:number,height:number,flow:Vec,phase:number,mass:number,fade:number,time:number) {
    this.stage.plume(sub(p,this.eye),radius,height,flow,phase,mass,fade,time)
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
    this.level=seaLevel(f.time)
    this.reach = f.quality.reach
    this.shaded = f.quality.detail
    this.stage.begin(this,f,width,height)
  }

  // A 36 m wide local map fades over its outer tenth. Include nearby
  // off-screen objects so turning past a branch cannot erase its shadow.
  casts(p: Vec,radius: number) {
    if(!this.shaded) return false
    const beam=this.stage.beam
    const dx=p.x-this.eye.x,dy=p.y-this.eye.y,dz=p.z-this.eye.z
    if(beam.w>0) {
      const x=dx-beam.x,y=dy-beam.y,z=dz-beam.z
      if(x*x+y*y+z*z<=(radius+beam.w)**2) return true
      if(!this.stage.sunlit) return this.stage.inBeam(dx,dy,dz,radius)
    }
    const x=dx-this.forward.x*7
    const y=dy-this.forward.y*7
    const z=dz-this.forward.z*7
    const light=this.stage.light
    const d=x*light.x+y*light.y+z*light.z
    return (d>-23-radius && d<49+radius && (x*x+y*y+z*z-d*d)<(22+radius)**2) ||
      this.stage.inBeam(dx,dy,dz,radius)
  }

  burrow(offset:Vec,size:number) {
    this.stage.burrow(offset,size)
  }

  floe(model:BufferMesh,origin:Vec) {
    const p=sub(origin,this.eye)
    this.assets.floe(model,p,iceVisible(p,this.level,this.forward,this.right,this.up,this.sx,this.sy))
  }

  draw(model: BufferMesh, origin: Vec, center: Vec, radius: number) {
    this.stage.draw(model,sub(origin,this.eye),sub(center,origin),radius)
  }

  batch(model: BufferMesh, items: Float32Array, count: number, casters: number) {
    if(count) this.stage.batch(model,items,count,casters)
  }

  place(id: number, origin: Vec, yaw: number, roll=0, size=1) {
    return this.stage.place(id,sub(origin,this.eye),yaw,roll,size)
  }

  swim(id: number, origin: Vec, yaw: number, pitch: number, size: number, motion: Stroke) {
    return this.stage.swim(id,sub(origin,this.eye),yaw,pitch,size,motion)
  }

  lift(origin:Vec,phase:number,force:number) {
    const p=sub(origin,this.eye)
    if(force<=0 || dot(p,p)>=32*32 || !this.visible(origin,6.6)) return
    // Give each fixed vent a stable phase even if another one leaves
    // the frustum and the renderer compacts its point ranges.
    const offset=cell(Math.floor(origin.y),Math.floor(origin.x),Math.floor(origin.z))/2**28
    this.stage.lift(p,phase+offset,force)
  }

  end() {
    const {calls,triangles}=this.stage.end()
    this.calls=calls
    this.triangles=triangles
  }

  dispose() { this.stage.dispose() }
}
