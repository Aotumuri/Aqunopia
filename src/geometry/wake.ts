// The visibility test and all four vertex programs must agree on
// how far a passing observer can move a frond. Distances in metres,
// lateral swing in radians. A long trailing strap turns farther and
// lifts less than a short blade held by its own float.
export const branchingWake={
  radius2:3.42, onset:1.35, turn:.944, lift:.47, release:.736,
}
export const solitaryWake={
  radius2:6.25, onset:1.533, turn:1.534, lift:.184, release:1.166,
  support:.162, span:2.46,
}

// A short blade swings about the bearing of its own float. The
// influence decays before the outer boundary of the stipe wake.
export const bladeTurn={
  radius2:2.69, span:.065, angle:.796, softness:.1849,
}
