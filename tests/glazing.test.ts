import { test } from 'node:test'
import { registerHooks } from 'node:module'
import { pathToFileURL } from 'node:url'
import assert from 'node:assert/strict'
import { aliases } from '../tools/libraries.mjs'

const hooks=registerHooks({
  resolve(s,c,next){
    if(s==='three') return {url:pathToFileURL(aliases.three).href,shortCircuit:true}
    return next(s,c)
  },
})
const T=await import('three')
const { Colonies }=await import('../src/render/colonies.mjs')
const { fitWall,drawPanes,paneLayer,orderPanes }=await import('../src/render/glazing.mjs')
const { immerse }=await import('../src/render/physical.mjs')
const { ocean }=await import('../src/render/ocean.mjs')
hooks.deregister()

test('wall fit keeps area weights, a constant slope and separate cut edges',()=>{
  const g=new T.BufferGeometry()
  const attr=(array:number[],n:number)=>new T.Float32BufferAttribute(array,n)
  g.setAttribute('position',attr([0,0,0, 1,0,0, 0,1,0, -2,0,0, 0,0,0, 1,0,0, 0,1,0],3))
  g.setAttribute('uv',attr([.4,0, .7,0, .6,0, .1,0, .4,.25, .7,.25, .6,.25],2))
  g.setIndex([0,1,2, 2,3,0, 4,5,6, 0,0,0])
  const map=new T.Texture()
  map.repeat.set(4,4)
  fitWall(g,map)
  const w=g.getAttribute('wedge')
  assert.equal(w.array.byteLength,21)
  const sample=(i:number)=>new T.Vector3().fromBufferAttribute(w,i)
  for(const [i,x] of [.2,.3,.2,.15].entries())
    assert(sample(i).distanceTo(new T.Vector3(x,.2,0))<.006)
  for(let i=4;i<7;i++) assert.equal(sample(i).length(),0)
})

test('a pane holds the distant optical path while its solid neighbour casts at every capacity',()=>{
  const u=ocean(),scene=new T.Scene(),root=new T.Group()
  for(const name of ['m80','m82']){
    const m=new T.MeshStandardMaterial()
    m.name=name
    m.side=T.DoubleSide
    immerse(m,u)
    assert.equal(m.side,T.FrontSide)
    assert.equal(m.transparent,name==='m82')
    assert.equal(m.depthWrite,name==='m80')
    const program={...T.ShaderLib.standard,uniforms:{}}
    m.onBeforeCompile(program)
    assert.equal(program.vertexShader.includes('attribute vec3 wedge;'),name==='m82')
    assert.equal(program.fragmentShader.includes('textureLod(uPaneColor'),name==='m82')
    if(name==='m82') {
      assert.equal(m.blending,T.CustomBlending)
      assert.deepEqual([m.blendSrc,m.blendDst],[T.SrcAlphaFactor,T.OneMinusSrcAlphaFactor])
      assert.deepEqual([m.blendSrcAlpha,m.blendDstAlpha],[T.ZeroFactor,T.OneFactor])
      assert(program.fragmentShader.indexOf('gl_FragColor.rgb = underWater')<
        program.fragmentShader.indexOf('textureLod(uPaneColor'))
    }
    root.add(new T.Mesh(new T.BoxGeometry(),m))
  }
  const group=new Colonies(root,()=>{},null,true)
  for(const n of [1,9]){
    scene.clear()
    group.begin()
    for(let i=0;i<n;i++) group.plant({x:1,y:0,z:-1-i},0,1,[1,1,1])
    group.submit(scene)
    assert.equal(scene.children.length,2)
    for(const part of scene.children){
      const pane=part.material.name==='m82'
      assert.equal(part.layers.isEnabled(paneLayer),pane)
      assert.equal(part.layers.isEnabled(0),!pane)
      assert.equal(part.castShadow,!pane)
      assert.equal(part.userData.casters,pane?0:n)
    }
  }
  group.dispose()
  u.uAtlas.value.dispose()
})

test('late draw skips empty streams and restores the view, light masks and attachments on failure',()=>{
  const scene=new T.Scene(),camera=new T.PerspectiveCamera(),u=ocean()
  const target=new T.WebGLRenderTarget(1,1,{depthTexture:new T.DepthTexture(1,1)})
  const a=new T.PointLight(),b=new T.SpotLight(),mesh=new T.InstancedMesh(undefined,undefined,1)
  camera.layers.enable(6)
  const saved=camera.layers.mask
  b.layers.enable(paneLayer)
  mesh.layers.set(paneLayer)
  mesh.count=0
  scene.add(mesh,a,b)
  let clears=0
  const r={
    clearDepth(){clears++},
    render(){
      assert.equal(camera.layers.mask,1<<paneLayer)
      assert(a.layers.test(camera.layers) && b.layers.test(camera.layers))
      assert.equal(u.uPaneColor.value,target.texture)
      assert.equal(u.uPaneDepth.value,target.depthTexture)
      assert.equal(u.uPaneFar.value,camera.far)
      throw Error('render interrupted')
    },
  }
  assert.equal(orderPanes(scene),0)
  assert.equal(clears,0)
  mesh.count=1
  mesh.geometry=new T.BoxGeometry()
  assert.equal(orderPanes(scene),1)
  assert.throws(()=>drawPanes(r,scene,camera,u,target),/render interrupted/)
  assert.equal(clears,1)
  assert.equal(camera.layers.mask,saved)
  assert(!a.layers.isEnabled(paneLayer) && b.layers.isEnabled(paneLayer))
  assert.equal(u.uPaneColor.value,null)
  assert.equal(u.uPaneDepth.value,null)
  assert.equal(u.uPaneFar.value,0)
  u.uAtlas.value.dispose()
  target.dispose()
})

test('back walls cannot cut into a nearer reflection or steal a tier transition',()=>{
  const scene=new T.Scene()
  const bars=new T.Mesh(),fixture=new T.SpotLight()
  function panes(depths:number[]) {
    const g=new T.BoxGeometry()
    const m=new T.InstancedMesh(g,undefined,depths.length)
    const cut=new T.InstancedBufferAttribute(new Float32Array(depths.length*2),2)
    g.setAttribute('tierCut',cut)
    m.layers.set(paneLayer)
    for(const [i,d] of depths.entries()) {
      m.setMatrixAt(i,new T.Matrix4().makeTranslation(0,0,-d))
      m.setColorAt(i,new T.Color(d,d,d))
      cut.setXY(i,-d,d)
    }
    return m
  }
  const near=panes([1,18,4,31]),far=panes([24,22])
  scene.add(near,bars,far,fixture)
  assert.equal(orderPanes(scene),2)
  for(const [i,expected] of [far,bars,near,fixture].entries())
    assert.equal(scene.children[i],expected)
  const frame=new T.Matrix4(),tint=new T.Color()
  for(const [i,d] of [31,18,4,1].entries()){
    near.getMatrixAt(i,frame)
    near.getColorAt(i,tint)
    assert.equal(frame.elements[14],-d)
    assert.equal(tint.r,d)
    const cut=near.geometry.getAttribute('tierCut')
    assert.deepEqual([cut.getX(i),cut.getY(i)],[-d,d])
  }
})
