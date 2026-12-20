import { vec } from '../core/math.ts'

interface Point { x:number, y:number }
interface Look extends Point { id:number, active:boolean }
const slop=7
export const reach=54

// Roles belong to the initial contact. A long sweep can cross the centre
// of the glass or the other finger without swapping the two commands.
export class TouchSwim {
  readonly thrust=vec()
  private left=new Map<number,Point>()
  private right?:Look
  private single?:number
  origin:Point={x:0,y:0}
  get vertical() { return this.left.size===2 }

  private centre() {
    let x=0,y=0
    for(const p of this.left.values()) { x+=p.x; y+=p.y }
    const n=this.left.size||1
    return {x:x/n,y:y/n}
  }
  private recenter() {
    this.origin=this.centre()
    this.thrust.x=this.thrust.y=this.thrust.z=0
  }
  press(id:number,x:number,y:number,onLeft:boolean) {
    this.single=this.left.size || this.right ? undefined : id
    if(onLeft) {
      if(this.vertical) return false
      this.left.set(id,{x,y})
      this.recenter()
    } else {
      if(this.right) return false
      this.right={id,x,y,active:false}
    }
    return true
  }
  // Return a look delta or zero for actual translation. Undefined includes
  // tremor and recentering, which must never cancel an automatic swim.
  move(id:number,x:number,y:number) {
    const r=this.right
    if(r?.id===id) {
      const dx=x-r.x,dy=y-r.y
      if(!r.active && Math.hypot(dx,dy)<=slop) return
      this.single=undefined
      r.x=x
      r.y=y
      r.active=true
      return {dx,dy}
    }
    const p=this.left.get(id)
    if(!p) return
    p.x=x
    p.y=y
    const c=this.centre()
    const dx=this.vertical?0:c.x-this.origin.x, up=this.origin.y-c.y
    const d=Math.hypot(dx,up)
    const gain=d>slop?Math.min(1,(d-slop)/(reach-slop))/d:0
    this.thrust.x=dx*gain
    this.thrust.z=this.vertical?0:up*gain
    this.thrust.y=this.vertical?up*gain:0
    if(!gain) return
    this.single=undefined
    return {dx:0,dy:0}
  }
  release(id:number) {
    if(this.left.delete(id)) this.recenter()
    if(this.right?.id===id) this.right=undefined
    const tap=id===this.single
    if(tap) this.single=undefined
    return tap
  }
  clear() {
    this.left.clear()
    this.right=this.single=undefined
    this.recenter()
  }
}
