type SyncPort=Pick<WebGL2RenderingContext,'fenceSync'|'clientWaitSync'|'deleteSync'|
  'SYNC_GPU_COMMANDS_COMPLETE'|'TIMEOUT_EXPIRED'|'WAIT_FAILED'>

// Keep camera turns and instrument gestures close to the displayed sea.
// A fence covers just the submitted ocean. Never block a browser callback
// on the GPU. The browser flushes the command stream at the frame boundary.
export class FrameQueue {
  private pending:WebGLSync[]=[]
  private deferred=0
  private available=true
  private port:SyncPort

  constructor(port:SyncPort) { this.port=port }
  get held() { return this.deferred>0 }

  reset() {
    for(const item of this.pending) this.port.deleteSync(item)
    this.pending.length=0
    this.deferred=0
  }

  // Return the time between real submissions so adaptive quality can still
  // detect a slow ocean even when the browser clock runs at full speed.
  begin(elapsed:number) {
    const gl=this.port
    const total=this.deferred+elapsed
    if(this.pending.length>=3) {
      const result=gl.clientWaitSync(this.pending[0],0,0)
      if(result===gl.TIMEOUT_EXPIRED && total<200) {
        this.deferred=total
        return
      }
      // At the simulation's catch-up limit, offer another frame even
      // on a slow device. Disable the optimization on a driver error.
      if(result===gl.WAIT_FAILED) {
        this.available=false
        this.reset()
      } else gl.deleteSync(this.pending.shift()!)
    }
    this.deferred=0
    return total
  }

  submitted() {
    if(!this.available) return
    const gl=this.port, item=gl.fenceSync(gl.SYNC_GPU_COMMANDS_COMPLETE,0)
    if(item) this.pending.push(item)
    else {
      this.available=false
      this.reset()
    }
  }
}
