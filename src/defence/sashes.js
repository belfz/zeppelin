import { MathUtils, Vector3 } from 'three'

// Blender supplies each leaf's actual hinge and local axis, including
// the slight taper of the car. Both sides work independently of the view.
export function sashes(ship) {
  const leaves = []
  ship.traverse((node) => {
    if (!node.userData.casementAxis) return
    const [x, y, z] = node.userData.casementAxis
    const angle = node.userData.casementTravel
    leaves.push({ node, axis: new Vector3(x, z, -y).normalize(), angle })
  })
  let last = 0
  return (value) => {
    if (value === last) return
    last = value
    for (const { node, axis, angle } of leaves) {
      // The top edge lifts first and lands last, clearing the other grip.
      const t = angle < 0 ? MathUtils.smoothstep(value, 0, 0.88) : MathUtils.smoothstep(value, 0.12, 1)
      node.quaternion.setFromAxisAngle(axis, angle * t)
    }
  }
}
