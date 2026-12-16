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

// Spheres in shoot heights, enclosing the moving blades at every
// resolution before local displacement. The long horizontal crowns need
// their own stations. Both camera and light use these same bounds.
const base=[[0,.137,0,.169],[.021,.387,0,.187],[.021,.637,0,.226]] as const
export const frondProfile={
  70:[...base,[.088,.852,-.014,.224],[.328,.956,.01,.316]],
  80:[...base,[.136,.885,.029,.248]],
  90:[...base,[.094,.862,0,.297],[.323,.97,.012,.365]],
  300:[...base,[.118,.917,-.022,.337]],
} as const

// Maximum motion of the support in metres. The swept extent of each
// blade around its moving attachment is included in the shoot radius.
export const shootRadius=.845
export const displacement=Math.max(...[solitaryWake,branchingWake].map(w=>
  w.release*Math.hypot(1,w.lift)))+.01

// Contact searches the three moving segments of the midrib. Extent
// bounds the search points. Lever bounds the deformation of any vertex.
// Both are fractions of the full stipe. Squared influence radii use m².
const strap=1.08,branch=1.32
export const bladeTurn={
  strap,branch,radius2:Math.max(strap,branch),extent:.231,lever:.22,angle:.742,
}
