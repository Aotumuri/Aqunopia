// Map the refracted interface onto two receivers in metres. Keep the
// depth transition identical in the water column and on solid surfaces.
export const upper=4.2,lower=11.5
export const lightAtDepth=`
float projectedLight(vec2 p, float level, float h) {
  vec2 bands=textureLod(uFocus,p,level).rg;
  return mix(bands.x,bands.y,smoothstep(${upper},${lower},h));
}
`
