// A color/depth pair must have matching coverage. A driver can round an
// unsupported request up, so select only an actual common sample count.
export function coverage(gl: WebGL2RenderingContext): number {
  const counts=(format:number):Int32Array=>
    gl.getInternalformatParameter(gl.RENDERBUFFER,format,gl.SAMPLES) ?? new Int32Array()
  const color=counts(gl.RGBA8),depth=counts(gl.DEPTH_COMPONENT24)
  return [4,2].find(n=>color.includes(n) && depth.includes(n)) ?? 0
}

// Spend coverage where one pixel still covers distant fronds and bars.
// At 1080p four samples already cost about 63 MiB in extra attachments.
// Keep full spatial resolution, contact and the edge pass on larger frames.
export function sampleCount(supported:number,width:number,height:number) {
  return width*height<=1920*1080 ? supported:0
}
