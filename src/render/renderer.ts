import { cross, dot, look, sub, unit, vec, type Vec } from '../core/math.ts'
import { seaLevel, sky, type Habitat } from '../world/ocean.ts'
import { waterTexture } from './atlas.ts'
import { collect, illuminate, type Light } from './lights.ts'
import { Resolve } from './resolve.ts'
import { Program, upload, type BufferMesh } from './gl.ts'
import { backgroundFS, backgroundVS } from './water.ts'
import { surfaceFS, surfaceVS } from './surface.ts'
import { dustFS, dustVS } from './particles.ts'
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
  water: Program
  scene: Program
  dust: Program
  atlas: WebGLTexture
  resolve: Resolve
  forward = vec()
  right = vec()
  up = vec()
  sx = 1
  sy = 1
  eye = vec()
  reach = 0
  calls = 0
  triangles = 0
  gpuBytes = 0
  maxSide: number

  constructor(canvas: HTMLCanvasElement) {
    const gl = canvas.getContext('webgl2', { alpha:false, antialias:false, powerPreference:'high-performance' })
    if (!gl) throw new Error('WebGL 2')
    this.canvas = canvas
    this.gl = gl
    this.maxSide=Math.min(gl.getParameter(gl.MAX_TEXTURE_SIZE),gl.getParameter(gl.MAX_RENDERBUFFER_SIZE),
      ...gl.getParameter(gl.MAX_VIEWPORT_DIMS))
    this.water = new Program(gl,backgroundVS,backgroundFS)
    this.scene = new Program(gl,surfaceVS,surfaceFS)
    this.dust = new Program(gl,dustVS,dustFS)
    this.atlas = waterTexture(gl)
    this.resolve = new Resolve(gl)
    gl.enable(gl.DEPTH_TEST)
    gl.depthFunc(gl.LEQUAL)
    gl.clearColor(.012,.13,.21,1)
  }

  mesh(data: Geometry, instanced = false) {
    const buffer = upload(this.gl,data,instanced)
    this.gpuBytes += buffer.bytes
    const release = buffer.dispose
    buffer.dispose = () => {
      this.gpuBytes -= buffer.bytes
      release()
      buffer.dispose = () => {}
    }
    return buffer
  }

  visible(p: Vec, radius: number) {
    const v = sub(p,this.eye)
    const z = dot(v,this.forward)
    return z > -radius && z < this.reach+radius &&
      Math.abs(dot(v,this.right)) < z*this.sx + radius*Math.sqrt(1+this.sx*this.sx) &&
      Math.abs(dot(v,this.up)) < z*this.sy + radius*Math.sqrt(1+this.sy*this.sy)
  }

  begin(f: Frame) {
    const {gl,canvas} = this
    const px = Math.min(f.quality.ratio,window.devicePixelRatio || 1,
      this.maxSide/Math.max(1,innerWidth,innerHeight), Math.sqrt(8_400_000/Math.max(1,innerWidth*innerHeight)))
    const width = Math.max(1,Math.floor(window.innerWidth*px))
    const height = Math.max(1,Math.floor(window.innerHeight*px))
    if (canvas.width!==width || canvas.height!==height) {
      canvas.width = width
      canvas.height = height
      gl.viewport(0,0,width,height)
    }
    this.resolve.begin(f.quality.detail,width,height)
    this.sy = Math.tan(f.fov*Math.PI/360)
    this.sx = this.sy * width/height
    this.forward = look(f.yaw,f.pitch)
    this.right = look(f.yaw+Math.PI/2)
    this.up = cross(this.right,this.forward)
    this.eye = f.eye
    this.reach = f.quality.reach
    this.calls = this.triangles = 0

    const {phase,daylight,warm} = sky(f.time)
    const sun = unit(vec(Math.cos(phase)*.73, .395+.153*Math.sin(phase),-.92))
    const near = (x: number) => x - Math.round(x/4096)*4096
    const eye = vec(near(f.eye.x),f.eye.y,near(f.eye.z))
    gl.clear(gl.COLOR_BUFFER_BIT|gl.DEPTH_BUFFER_BIT)
    gl.bindTexture(gl.TEXTURE_2D,this.atlas)
    const points=f.lights?.length ? collect(f.lights,f.eye) : []
    for (const shader of [this.water,this.dust,this.scene]) {
      shader.use()
      if(shader!==this.dust) illuminate(shader,points)
      shader.vector('uRight',this.right)
      shader.vector('uUp',this.up)
      shader.vector('uForward',this.forward)
      shader.vector('uEye',eye)
      shader.vector('uSun',sun)
      gl.uniform2f(shader.uniform('uScale'),this.sx,this.sy)
      gl.uniform4f(shader.uniform('uSea'),seaLevel(f.time)-f.eye.y,daylight,warm,f.water.silt)
      gl.uniform4f(shader.uniform('uZone'),f.water.cold,f.water.heat,f.water.forest,f.force)
      gl.uniform4f(shader.uniform('uFrame'),f.time,+f.lamp,this.reach,+f.quality.rays)
    }
    this.scene.integer('uInstanced',0)
  }

  draw(model: BufferMesh, origin: Vec) {
    const gl = this.gl
    gl.bindVertexArray(model.vao)
    this.scene.vector('uOffset',sub(origin,this.eye))
    gl.drawElements(gl.TRIANGLES,model.count,model.indexType,0)
    this.triangles += model.count/3
    this.calls++
  }

  batch(model: BufferMesh, items: Float32Array, count: number) {
    if (!count) return
    const gl = this.gl
    gl.bindVertexArray(model.vao)
    gl.bindBuffer(gl.ARRAY_BUFFER,model.instances)
    gl.bufferData(gl.ARRAY_BUFFER,items,gl.DYNAMIC_DRAW,0,count*8)
    this.scene.vector('uOffset',vec())
    this.scene.integer('uInstanced',1)
    gl.drawElementsInstanced(gl.TRIANGLES,model.count,model.indexType,0,count)
    this.scene.integer('uInstanced',0)
    this.triangles += model.count*count/3
    this.calls++
  }

  end(quality: Quality) {
    const gl = this.gl
    gl.bindVertexArray(null)
    this.water.use()
    gl.drawArrays(gl.TRIANGLES,0,3)
    this.dust.use()
    gl.enable(gl.BLEND)
    gl.blendFunc(gl.SRC_ALPHA,gl.ONE)
    gl.depthMask(false)
    gl.drawArrays(gl.POINTS,0,quality.dust)
    gl.depthMask(true)
    gl.disable(gl.BLEND)
    this.resolve.end(this.reach*2.2)
    this.calls += this.resolve.target ? 3 : 2
  }

  dispose() {
    this.resolve.dispose()
    this.water.dispose()
    this.scene.dispose()
    this.dust.dispose()
    this.gl.deleteTexture(this.atlas)
  }
}
