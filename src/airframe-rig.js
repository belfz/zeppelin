const deg = Math.PI / 180
export const fullAhead = 34 // metres per second
// Faster cars drive a coarser propeller. Only part of the airspeed gain
// comes from faster shaft rotation. The endurance kit is geared lower.
export function gearing(tune) {
  if (!tune?.grade) return 1
  const increase = tune.ahead / fullAhead - 1
  return 1 + increase * (tune.kit === 'albatross' ? 0.18 : 0.39)
}
export const hingeLimits = { yaw: 24 * deg, pitch: 22 * deg }

// Blender places both hinges of each pair in the same ship basis. +X
// points aft, so positive yaw swings the trailing edge to starboard (−Z)
// and positive elevator raises it. The caller eases these inputs.
export function tailRig(ship) {
  const limit = (value) => Math.min(1, Math.max(-1, value))
  const surfaces = ship.children.filter((node) => node.userData.tailSurface)
  return (turn, lift) => {
    const yaw = hingeLimits.yaw * limit(turn)
    const pitch = hingeLimits.pitch * limit(lift)
    for (const node of surfaces) {
      if (node.userData.tailSurface === 'rudder') node.rotation.y = yaw
      else node.rotation.z = pitch
    }
  }
}
