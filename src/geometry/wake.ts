// The visibility test and all four vertex programs must agree on
// how far a passing observer can move a frond. Distances in metres,
// lateral swing in radians. A long trailing strap turns farther and
// lifts less than a short blade held by its own float.
export const branchingWake={
  // Horizontal offset in stipe heights, vertical transition in metres.
  across:[.129,.243] as const, below:0.352, depth:0.47,
  radius2:3.42, onset:1.35, turn:.944, lift:.47, release:.736,
}
export const solitaryWake={
  radius2:6.25, onset:1.533, turn:1.534, lift:.184, release:1.166,
  support:.162, span:2.46,
}

// Contact searches the three moving segments of the midrib. Extent
// bounds the search points. Lever bounds the deformation of any vertex.
// Both are fractions of the full stipe. Squared influence radii use m².
const strap=1.08,branch=1.32
export const bladeTurn={
  strap,branch,radius2:Math.max(strap,branch),extent:.231,lever:.22,angle:.742,
}
