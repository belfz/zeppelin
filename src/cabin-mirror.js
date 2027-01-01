import { batchCabins } from './seating.js'
import { Frustum, Matrix4, Vector3 } from 'three'
import { Reflector } from 'three/addons/objects/Reflector.js'
import { mapDisplay } from './exposure.js'
import { cabinGap, halfJamb } from './cabin-spill.js'

// Limit the angular extent of the glass to rays that clear both faces of
// the frame and the moving panel behind it. The panel and frame can hide
// different ends of a mirror as the player walks past a half-open door.
function throughDoor(door, pane, x, along, depth) {
  const gap = cabinGap(door)
  if (!gap) return false
  const dz = Math.abs(pane.position.z) - depth
  const dx = pane.position.x - x
  const a = dx / (dz - 0.375)
  const b = dx / (dz + 0.375)
  let left = Math.min(a, b)
  let right = Math.max(a, b)
  for (const plane of [1.30, 1.50]) {
    if (depth >= plane) continue
    left = Math.max(left, (-halfJamb - along) / (plane - depth))
    right = Math.min(right, (halfJamb - along) / (plane - depth))
  }
  right = Math.min(right, (gap - halfJamb - along) / (Math.abs(door.y) - depth))
  return left <= right
}

// All mirrors share one render target. Layer 6 holds the shell and
// lights, layers 10 and up isolate the furnishings of each reflected room.
export function cabinMirror(renderer, scene, ship, stats, nav) {
  const cabinLayer = 6
  const panes = ship.children
    .filter((n) => n.userData.lookingGlass)
    .map((pane, i) => {
      const number = pane.userData.lookingGlass
      const room = nav.passengerRooms.find((r) => r.number === number)
      const door = nav.doors.find((d) => d.number === number)
      return { pane, silver: pane.material, room, door, layer: 10 + i }
    })
  for (const root of ship.children) {
    if (!root.userData.passengerDeck || root.userData.lookingGlass) continue
    const number = /^Room_(\d+)_/.exec(root.name)?.[1]
    const layer = number
      ? panes.find((p) => p.room.number === Number(number))?.layer
      : /^(Cabins_saloon|Personal_book|Passenger_switch|Switch_cabin)/.test(root.name)
        ? cabinLayer
        : undefined
    if (layer !== undefined) root.traverse((node) => node.layers.enable(layer))
  }
  for (const child of scene.children) if (child.isLight) child.layers.enable(cabinLayer)
  const originals = batchCabins(ship, scene)
  const mirror = new Reflector(panes[0].pane.geometry, {
    textureWidth: 512,
    textureHeight: 384,
    multisample: 0,
    color: 0xb5b8bb,
  })
  mirror.material.fragmentShader = mirror.material.fragmentShader.replace(
    '#include <tonemapping_fragment>',
    mapDisplay,
  )
  const matrix = new Matrix4(),
    frustum = new Frustum(),
    eye = new Vector3()
  stats.mirror = 0

  return (mode, camera) => {
    for (const { pane, silver } of panes) pane.material = silver
    if (mode !== 'interior') return
    camera.updateMatrixWorld()
    frustum.setFromProjectionMatrix(
      matrix.multiplyMatrices(camera.projectionMatrix, camera.matrixWorldInverse),
    )
    const { x, z } = camera.position
    for (const { pane, room, door, layer } of panes) {
      const along = x + 125 - room.station
      const depth = room.side === 'port' ? z : -z
      if (depth < -1.4 || depth > 5.7) continue
      if (depth > 1.4 && Math.abs(along) > 22 / 12) continue
      if (door && depth < Math.abs(door.y) && !throughDoor(door, pane, x, along, depth)) continue
      pane.updateWorldMatrix(true, false)
      eye.copy(camera.position).applyMatrix4(matrix.copy(pane.matrixWorld).invert())
      if (eye.z < 0 || eye.z > 5.2 || !frustum.intersectsObject(pane)) continue
      mirror.matrixWorld.copy(pane.matrixWorld)
      const reflection = mirror.getReflectionCamera(camera)
      reflection.layers.set(cabinLayer)
      reflection.layers.enable(layer)
      originals.matrix.copy(ship.matrixWorld)
      originals.matrixWorldNeedsUpdate = true
      originals.visible = true
      try {
        mirror.onBeforeRender(renderer, scene, camera)
      } finally {
        originals.visible = false
      }
      pane.material = mirror.material
      stats.mirror++
      return
    }
  }
}
