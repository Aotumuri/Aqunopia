// At regional scale the two-metre survey cells may project to just a
// few pixels. Stamp their true centres into one reusable transparent
// surface instead of issuing thousands of overlapping Canvas paths.
import type { ChartFrame } from '../explore/projection.ts'

export const seabed=['#8fe2f2','#73dcf1','#67caee','#61b7ed','#6ba3ed','#8c99e7']
export const solid='#d3c4fa'

function colour(value:string) {
  const rgba=new Uint8Array([1,3,5].map(i=>parseInt(value.slice(i,i+2),16)).concat(227))
  return new Uint32Array(rgba.buffer)[0]
}
const tones=[...seabed,solid].map(colour)

export class ReturnLayer {
  private layer=document.createElement('canvas')
  private ink=this.layer.getContext('2d')!
  private data?:ImageData
  private pixels!:Uint32Array
  private unit=1
  private stride=0

  start(f:ChartFrame,unit:number) {
    const w=4+Math.round(f.width/unit),h=4+Math.round(f.height/unit)
    this.unit=unit
    if(this.stride!==w || this.layer.height!==h || !this.data) {
      this.stride=this.layer.width=w
      this.layer.height=h
      this.data=this.ink.createImageData(w,h)
      this.pixels=new Uint32Array(this.data.data.buffer)
    } else this.pixels.fill(0)
  }

  put(x:number,y:number,wall:boolean,hue:number) {
    const p=this.pixels,w=this.stride
    const i=(2+Math.floor(x/this.unit))+(2+Math.floor(y/this.unit))*w
    const v=tones[wall?seabed.length:hue]
    p[i]=p[i-1]=p[i+1]=p[i-w]=p[i+w]=v
    if(!wall) p[i-w-1]=p[i-w+1]=p[i+w-1]=p[i+w+1]=v
  }

  paint(p:CanvasRenderingContext2D,f:ChartFrame) {
    if(!this.data) return
    this.ink.putImageData(this.data,0,0)
    p.drawImage(this.layer,2,2,this.stride-4,this.layer.height-4,0,0,f.width,f.height)
  }
}
