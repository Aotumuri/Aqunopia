import { arrival } from './precursor.mjs'

// A very small silhouette can arrive before the closer surface. Keep
// it in its own band. A single shared clock would finish too early for
// the near detail and make its shape jump twice during download.
export function layeredPlant(library,build,id,lens,offset,yaw,size,tint,pitch,hidden=false) {
  const base=id-id%10
  function draw(rec,shade,onlyShadow,cut,coverage) {
    const group=library.group(rec,false)
    group.casts=shade
    if(onlyShadow) group.shadowCopies.push({offset,yaw,size,pitch,cut})
    else group.plant(offset,yaw,size,tint,pitch,cut,coverage)
    if(shade && cut) group.arriving=true
  }

  function layer(index,coverage,onlyShadow=false) {
    const ready=library.request(index,'layered',true)
    let preview=library.records.get(index+3)
    if(!ready) preview??=library.local(index+3,build(base,index-base),true)
    const weight=arrival(library,preview,ready)
    const shade=index===base+2
    if(weight<1) draw(preview,shade,onlyShadow,weight?-weight:0,coverage)
    if(weight>0) draw(ready,shade,onlyShadow,weight===1?0:weight,coverage)
  }

  if(!hidden) {
    layer(id,lens)
    if(lens) layer(id+1,-lens)
  }
  // Use exactly one shadow at every distance, including hidden growth.
  if(hidden || id+(lens?1:0)<base+2) layer(base+2,0,true)
  return true
}
