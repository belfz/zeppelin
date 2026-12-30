const deg = Math.PI / 180
export const fullAhead = 34 // metres per second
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
