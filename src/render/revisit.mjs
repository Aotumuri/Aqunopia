// Recently retired rigid meshes can be needed on the return leg. Keep
// them separate from the active tiers, especially from shadow fallback.
// Charge the instance streams and the union of the leased bitmaps here.
// These bytes already belong to the renderer, so never add them twice.
export class Revisit {
  entries=new Map()
  sources=new Map()
  bytes=0

  constructor(dispose,limit=6*1024*1024) {
    this.dispose=dispose
    this.limit=limit
  }

  remove(id) {
    const item=this.entries.get(id)
    if(!item)return
    this.entries.delete(id)
    this.bytes-=item.direct
    for(const src of item.sources){
      const count=this.sources.get(src)
      if(count>1)this.sources.set(src,count-1)
      else{
        this.sources.delete(src)
        this.bytes-=src.bytes
      }
    }
    return item.rec
  }

  take(id,kind,paired=false) {
    const rec=this.remove(id)
    if(!rec)return
    if(rec.kind!==kind || paired)this.dispose(rec,true)
    else return rec
  }

  begin(time,frame) {
    if(time<this.time)this.clear(true)
    this.advancing=time>this.time
    if(this.advancing)this.lastAdvance=frame
    else if(frame-this.lastAdvance>300 && this.entries.size)this.clear(true)
    this.time=time
    this.frame=frame
    for(const [id,e] of this.entries){
      const age=frame-e.frame
      // Advancing scenes get one short turn. Bound frozen clocks too.
      if(time-e.time<20 && age<=2400)break
      this.dispose(this.remove(id),true)
    }
  }

  keep(rec) {
    const {assets,kind,lease,group}=rec
    if(!this.advancing || kind!=='rigid' || !assets || !lease || rec.paired || rec.objects.length)return false
    const direct=assets.meshBytes+assets.textureBytes+(group?group.stride*group.capacity:0)
    const sources=lease.storage
    const cost=sources.reduce((n,src)=>n+src.bytes,direct)
    if(!(cost>0 && cost<=this.limit))return false
    this.entries.set(rec.id,{rec,direct,sources,time:this.time,frame:this.frame})
    this.bytes+=direct
    for(const src of sources){
      const count=this.sources.get(src)??0
      if(!count)this.bytes+=src.bytes
      this.sources.set(src,count+1)
    }
    while(this.bytes>this.limit)
      this.dispose(this.remove(this.entries.keys().next().value),true)
    return true
  }

  clear(retire=false) {
    for(const {rec} of this.entries.values())this.dispose(rec,retire)
    this.entries.clear()
    this.sources.clear()
    this.bytes=0
  }
}
