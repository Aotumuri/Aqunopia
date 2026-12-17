import * as T from 'three'
import { TAU, clamp, vec } from '../core/math.ts'
import { vases } from '../geometry/vases.ts'

const {sin,cos}=Math

// A continuous wall doubles back through the mouth. Reconstruct the same
// bending axes and folded apertures from the compact Blender measurements.
export function column(row) {
  const [x,y,z,u,v,h,r,flat,dx,dz,a,b,phase,lip,curl]=row.map(i=>i*.001)
  const slope=Math.hypot(u,v)
  function at(t) {
    const d=t*(.74+.26*t),w=r*.317*(sin(6*t+a)-sin(a))*t/slope
    return vec(x+d*u+v*w,y+h*t,z+d*v-u*w)
  }
  function point(angle,t,side) {
    const i=sin(angle),j=cos(angle),f=dx*i+dz*j
    const fold=.141*sin(2*angle+a)+.091*cos(3*angle+b-2*t)+.064*sin(5*angle+phase+4*t)
    const width=.57+.3*t+.33*t*t+.123*sin(t*5.7+phase)-(.512-.301*t)*side
    const span=width*(1+fold*(.74+.26*sin(t*2.9)))
    const roll=t*t*(t*(lip*sin(2*angle+phase)+curl*f+.07*sin(7*angle+a))-(u*i+v*j)*span/h)
    const p=at(t),pinch=f*(flat-1)*t
    const rib=sin(11*angle-18*t+b)*cos(8*angle+41*t+phase)
    const cone=Math.max(0,sin(14*angle+8*t+a)*sin(53*t+fold+phase))
    const relief=(1-side)*clamp(14*(1-t))*(.0022*rib+.0048*cone**4)
    const size=r*span+relief
    return vec(p.x+(i+dx*pinch)*size,p.y+r*roll,p.z+(j+dz*pinch)*size)
  }
  return {at,point}
}

function course(level) {
  const steps=[15,8,4][level],inside=Math.floor(steps/2),rows=[]
  for(let i=0;i<steps;i++) rows.push([i*.977/steps,0])
  if(level<2) rows.push([.965,0])
  rows.push([1,.29],[.99,.81])
  if(level<2) rows.push([.947,1])
  for(let i=1;i<=inside;i++) rows.push([.939-.693*i/inside,1])
  return rows
}

function sleeve(buffers,model,rows,n) {
  const {pos,index,color,uv}=buffers
  let first
  rows.forEach(([t,side],k)=>{
    first=pos.length/3
    for(let i=0;i<n;i++) {
      const a=TAU*i/n,p=model.point(a,t,side)
      pos.push(p.x,p.y,p.z)
      if(uv) uv.push(p.x+.717*p.z+.116*p.y,p.y+.231*p.z-.081*p.x)
      const edge=clamp(1-26*(1-t))
      const patch=sin(41*p.x+83*p.z+11*p.y)+.53*sin(19*p.z+69*p.y-97*p.x)
      const value=(.719+.171*patch)*(.51+.49*clamp(p.y*7))*(1-.746*side*(1-edge))
      const shade=.08*patch+.23*edge
      color.push((.191+shade)*value,(.225+.64*shade)*value,(.31+.38*shade)*value,1)
      const u=first+i,v=first+(i+1)%n
      if(k) index.push(u-n,v-n,u,u,v-n,v)
      else if(i>1) index.push(first,u,u-1)
    }
  })
  for(let i=2;i<n;i++) index.push(first,first+i-1,first+i)
}

export function vase(_base,level) {
  const buffers={pos:[],color:[],index:[],uv:level===2?null:[]},rows=course(level)
  for(const row of vases) sleeve(buffers,column(row),rows,[41,19,9][level])
  const g=new T.BufferGeometry()
  g.setAttribute('position',new T.Float32BufferAttribute(buffers.pos,3))
  const colors=new Uint8ClampedArray(buffers.color.map(v=>255*v))
  g.setAttribute('color',new T.BufferAttribute(new Uint8Array(colors.buffer),4,true))
  g.setIndex(buffers.index)
  g.computeVertexNormals()
  const mat=new T.MeshStandardMaterial({vertexColors:true,roughness:.804})
  if(buffers.uv) {
    g.setAttribute('uv',new T.Float32BufferAttribute(buffers.uv,2))
    mat.defines={USE_UV:1}
    mat.name='m86'
  } else mat.name='m02'
  return new T.Mesh(g,mat)
}

// Borrow the resident bed atlas for a coarse porous wall until the
// sculpt's own normal and colour pair arrives. Planar coordinates keep
// the texture continuous around a folded lip without an axial seam.
const pores=`
vec4 cortex=texture(uAtlas,vUv*6.431);
vec4 tissue=texture(uAtlas,vUv*15.52+.126*cortex.rg);
float pit=smoothstep(.389,.578,cortex.r*.53+cortex.a*.261+tissue.g*.209);
diffuseColor.rgb*=.427+.483*cortex.g+.307*tissue.g+.344*pit;
`
const relief=`
#include <normal_fragment_maps>
vec3 gx=dFdx(-vViewPosition),gy=dFdy(-vViewPosition);
vec3 bx=cross(gy,normal),by=cross(normal,gx);
float jac=dot(gx,bx);
float h=.00417*cortex.g+.00221*cortex.r+.00181*pit+.00093*tissue.g;
vec3 tilt=bx*dFdx(h)+by*dFdy(h);
normal=normalize(normal-tilt*sign(jac)/max(abs(jac),1.e-8));
`

export function porous(shader) {
  shader.fragmentShader=shader.fragmentShader
    .replace('#include <map_fragment>',pores)
    .replace('#include <normal_fragment_maps>',relief)
}
