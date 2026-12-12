import { Program } from './gl.ts'
import { backgroundVS } from './water.ts'

// Reconstruct view depth using the same projection as the surface pass.
// Opposite sample pairs cancel a smooth slope. Reject large discontinuities
// so a nearby fin doesn't darken an unrelated surface across the water.
const resolveFS = `#version 300 es
precision highp float;
uniform highp sampler2D uDepth;
uniform sampler2D uColor;
uniform vec2 uPixel;
uniform float uFar;
in vec2 uv;
out vec4 pixel;
float eye(vec2 p){
  float z = texture(uDepth,p).r;
  return .052*uFar / max(.052,uFar-z*(uFar-.052));
}
float contact(vec2 p, vec2 r, float z, float range){
  vec2 d = (z-vec2(eye(p+r),eye(p-r)))/range;
  float fade = 1.-smoothstep(.65,1.42,max(abs(d.x),abs(d.y)));
  return fade*smoothstep(.012,.55,d.x+d.y);
}
float brightness(vec3 c){return dot(c,vec3(.25,.6,.15));}

void main() {
  vec2 p = uv*.5+.5;
  vec3 c = texture(uColor,p).rgb;
  vec3 l = texture(uColor,p-vec2(uPixel.x,0.)).rgb;
  vec3 r = texture(uColor,p+vec2(uPixel.x,0.)).rgb;
  vec3 a = texture(uColor,p-vec2(0.,uPixel.y)).rgb;
  vec3 b = texture(uColor,p+vec2(0.,uPixel.y)).rgb;
  vec2 g = vec2(brightness(r-l),brightness(b-a));
  float edge = smoothstep(.047,.34,length(g));
  vec3 mid = (l+r+a+b)*.25;
  vec2 axis = vec2(-g.y,g.x) / (.0001+length(g)) * uPixel;
  vec3 along = (texture(uColor,p+.88*axis).rgb+texture(uColor,p-.88*axis).rgb)*.5;
  vec3 filtered = mix(c,along,.39*edge);
  float spike = smoothstep(.13,.42,abs(brightness(mid-c)));
  c = mix(filtered,mid,.15*edge+.29*spike);
  float z=eye(p);
  if(z<44.) {
    float px = clamp(.026/(z*uPixel.y),1.6,10.);
    vec2 s = uPixel * px;
    float range = .23+.036*z;
    float shade = contact(p,s*vec2(1.,.19),z,range)+contact(p,s*vec2(-.19,1.),z,range)
      + contact(p,s*vec2(.32,.47),z,range*.63)+contact(p,s*vec2(.47,-.32),z,range*.63);
    c *= 1.-vec3(.12,.101,.076)*shade*(1.-smoothstep(11.,44.,z));
  }
  pixel=vec4(c,1.);
}`

export class Resolve {
  gl: WebGL2RenderingContext
  shader: Program
  target?: WebGLFramebuffer
  color?: WebGLTexture
  depth?: WebGLTexture
  width=0
  height=0
  failed=false

  constructor(gl: WebGL2RenderingContext) {
    this.gl=gl
    this.shader=new Program(gl,backgroundVS,resolveFS)
  }

  private image(depth: boolean) {
    const gl=this.gl
    const texture=gl.createTexture()!
    gl.bindTexture(gl.TEXTURE_2D,texture)
    gl.texStorage2D(gl.TEXTURE_2D,1,depth?gl.DEPTH_COMPONENT24:gl.RGBA8,this.width,this.height)
    const filter=depth?gl.NEAREST:gl.LINEAR
    gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_MIN_FILTER,filter)
    gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_MAG_FILTER,filter)
    gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_WRAP_S,gl.CLAMP_TO_EDGE)
    gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_WRAP_T,gl.CLAMP_TO_EDGE)
    gl.framebufferTexture2D(gl.FRAMEBUFFER,depth?gl.DEPTH_ATTACHMENT:gl.COLOR_ATTACHMENT0,gl.TEXTURE_2D,texture,0)
    return texture
  }

  begin(enabled: boolean,width: number,height: number) {
    const gl=this.gl
    if(this.target && (!enabled || width!==this.width || height!==this.height)) this.release()
    if(!enabled || this.failed) return
    if(this.target) {
      gl.bindFramebuffer(gl.FRAMEBUFFER,this.target)
      return
    }
    this.target=gl.createFramebuffer()!
    gl.bindFramebuffer(gl.FRAMEBUFFER,this.target)
    this.width=width
    this.height=height
    this.color=this.image(false)
    this.depth=this.image(true)
    if(gl.checkFramebufferStatus(gl.FRAMEBUFFER)!==gl.FRAMEBUFFER_COMPLETE) {
      gl.bindFramebuffer(gl.FRAMEBUFFER,null)
      this.failed=true
      this.release()
    }
  }

  end(far: number) {
    if(!this.target) return
    const {gl,shader}=this
    gl.bindFramebuffer(gl.FRAMEBUFFER,null)
    gl.disable(gl.DEPTH_TEST)
    shader.use()
    shader.integer('uColor',0)
    shader.integer('uDepth',1)
    gl.uniform1f(shader.uniform('uFar'),far)
    gl.uniform2f(shader.uniform('uPixel'),1/this.width,1/this.height)
    gl.bindTexture(gl.TEXTURE_2D,this.color!)
    gl.activeTexture(gl.TEXTURE1)
    gl.bindTexture(gl.TEXTURE_2D,this.depth!)
    gl.drawArrays(gl.TRIANGLES,0,3)
    gl.bindTexture(gl.TEXTURE_2D,null)
    gl.activeTexture(gl.TEXTURE0)
    gl.enable(gl.DEPTH_TEST)
  }

  release() {
    const gl=this.gl
    if(this.target) gl.deleteFramebuffer(this.target)
    if(this.color) gl.deleteTexture(this.color)
    if(this.depth) gl.deleteTexture(this.depth)
    this.target=this.color=this.depth=undefined
  }
  dispose() { this.release(); this.shader.dispose() }
}
