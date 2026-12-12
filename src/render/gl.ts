import { STRIDE, type Geometry } from '../geometry/mesh.ts'
import type { Vec } from '../core/math.ts'

type GL = WebGL2RenderingContext

export class Program {
  gl: GL
  handle: WebGLProgram
  loc = new Map<string, WebGLUniformLocation>()

  constructor(gl: GL, vs: string, fs: string) {
    this.gl = gl
    const program = gl.createProgram()!
    this.handle = program
    const shader = (kind: number, source: string) => {
      const shader = gl.createShader(kind)!
      gl.shaderSource(shader,source)
      gl.compileShader(shader)
      gl.attachShader(program,shader)
      gl.deleteShader(shader)
      return shader
    }
    const v = shader(gl.VERTEX_SHADER,vs)
    const f = shader(gl.FRAGMENT_SHADER,fs)
    gl.linkProgram(program)
    if (!gl.getProgramParameter(program,gl.LINK_STATUS)) {
      const reason = [gl.getShaderInfoLog(v),gl.getShaderInfoLog(f),gl.getProgramInfoLog(program)].join(' ')
      gl.deleteProgram(program)
      throw new Error(reason)
    }
  }

  use() { this.gl.useProgram(this.handle) }
  uniform(name: string) {
    if (!this.loc.has(name)) this.loc.set(name,this.gl.getUniformLocation(this.handle,name)!)
    return this.loc.get(name)!
  }
  vector(name: string, p: Vec) { this.gl.uniform3f(this.uniform(name),p.x,p.y,p.z) }
  integer(name: string, n: number) { this.gl.uniform1i(this.uniform(name),n) }
  dispose() { this.gl.deleteProgram(this.handle) }
}

export interface BufferMesh {
  vao: WebGLVertexArrayObject
  dispose: () => void
  instances: WebGLBuffer | null
  count: number
  bytes: number
  indexType: number
}

export function upload(gl: GL, data: Geometry, instanced = false): BufferMesh {
  const vao = gl.createVertexArray()!
  const positions = gl.createBuffer()!
  const triangles = gl.createBuffer()!
  gl.bindVertexArray(vao)
  gl.bindBuffer(gl.ARRAY_BUFFER,positions)
  gl.bufferData(gl.ARRAY_BUFFER,data.vertices,gl.STATIC_DRAW)
  gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER,triangles)
  // WebGL reserves the largest value for fixed primitive restart.
  const small = data.vertices.length/STRIDE <= 65535
  const list = small ? new Uint16Array(data.indices) : data.indices
  gl.bufferData(gl.ELEMENT_ARRAY_BUFFER,list,gl.STATIC_DRAW)
  for (let i = 0; i < 5; i++) {
    gl.enableVertexAttribArray(i)
    gl.vertexAttribPointer(i, i===4 ? 2 : 3,gl.FLOAT,false,STRIDE*4,i*12)
  }
  const instances = instanced ? gl.createBuffer() : null
  if (instances) {
    gl.bindBuffer(gl.ARRAY_BUFFER,instances)
    for (let i=5; i<=6; i++) {
      gl.enableVertexAttribArray(i)
      gl.vertexAttribPointer(i,4,gl.FLOAT,false,32,(i-5)*16)
      gl.vertexAttribDivisor(i,1)
    }
  }
  gl.bindVertexArray(null)
  return {
    vao, instances, count:data.indices.length,
    bytes: data.vertices.byteLength + list.byteLength,
    indexType:small ? gl.UNSIGNED_SHORT : gl.UNSIGNED_INT,
    dispose() {
      gl.deleteVertexArray(vao)
      gl.deleteBuffer(positions)
      gl.deleteBuffer(triangles)
      gl.deleteBuffer(instances)
    },
  }
}
