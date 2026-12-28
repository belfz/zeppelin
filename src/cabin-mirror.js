import { Frustum, Matrix4, Vector3 } from 'three'
import { Reflector } from 'three/addons/objects/Reflector.js'
import { mapDisplay } from './exposure.js'

// Reserve a reflection-only layer. The silvered Blender pane remains in the
// scene for probes, shadows and switch rays. No hull or sky pass in the glass.
export function cabinMirror(renderer, scene, ship, stats) {
  const cabinLayer = 6
  const pane = ship.children.find((n) => n.userData.lookingGlass)
  const silver = pane.material
  for (const root of ship.children) {
    if (
      root.userData.passengerDeck &&
      /^(Cabins_saloon|Room_|Personal_book|Passenger_switch|Switch_cabin)/.test(root.name) &&
      root !== pane
    ) root.traverse((node) => node.layers.enable(cabinLayer))
  }
  for (const child of scene.children) if (child.isLight) child.layers.enable(cabinLayer)
  const mirror = new Reflector(pane.geometry, {
    textureWidth: 512, textureHeight: 384, multisample: 0, color: 0xb5b8bb,
  })
  mirror.material.fragmentShader = mirror.material.fragmentShader.replace('#include <tonemapping_fragment>', mapDisplay)
  const matrix = new Matrix4(), frustum = new Frustum(), eye = new Vector3()
  stats.mirror = 0

  return (mode, camera) => {
    pane.material = silver
    if (mode !== 'interior') return
    pane.updateWorldMatrix(true, false)
    eye.copy(camera.position).applyMatrix4(matrix.copy(pane.matrixWorld).invert())
    // Local +Z points into the room. Include the open door and aisle approach.
    if (eye.z < 0 || eye.z > 5.2 || eye.x < -5.5 || eye.x > 1.65) return
    camera.updateMatrixWorld()
    frustum.setFromProjectionMatrix(matrix.multiplyMatrices(camera.projectionMatrix, camera.matrixWorldInverse))
    if (!frustum.intersectsObject(pane)) return

    // Run before the main submission so renderer counters include a separately
    // measurable pass. Never trigger another reflection during a cube capture.
    mirror.matrixWorld.copy(pane.matrixWorld)
    mirror.getReflectionCamera(camera).layers.set(cabinLayer)
    mirror.onBeforeRender(renderer, scene, camera)
    pane.material = mirror.material
    stats.mirror++
  }
}
