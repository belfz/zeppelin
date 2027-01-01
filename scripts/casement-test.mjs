import assert from 'node:assert/strict'
import {
  BufferAttribute,
  BufferGeometry,
  DoubleSide,
  Group,
  Mesh,
  MeshBasicMaterial,
  Raycaster,
  Vector3,
} from 'three'
import { sashes } from '../src/defence/sashes.js'
import { bridgeArmour, bridgeLiners } from '../src/defence/armour.js'
import { aperture, eye } from '../src/defence/window.js'

// The hinges and grips can be clear of the car but still intercept rounds.
// Use the real opening animation and the same permissible sight lines as the rifle.
export function verifyOpenPanes(nav, gltf, data) {
  const cabin = new Group()
  const material = new MeshBasicMaterial({ side: DoubleSide })
  for (const node of gltf.nodes) {
    if (!node.extras?.casementAxis && node.name !== 'Wheelhouse fairing') continue
    const frame = new Group()
    frame.userData = node.extras || {}
    frame.name = node.name
    if (node.translation) frame.position.fromArray(node.translation)
    for (const p of gltf.meshes[node.mesh].primitives) {
      const geometry = new BufferGeometry()
      geometry.setAttribute('position', new BufferAttribute(data(p.attributes.POSITION), 3))
      geometry.setIndex(new BufferAttribute(data(p.indices), 1))
      frame.add(new Mesh(geometry, material))
    }
    cabin.add(frame)
  }
  assert.equal(cabin.children.length, 5)
  const open = sashes(cabin)
  const belt = bridgeArmour()
  belt.add(bridgeLiners())
  cabin.add(belt)
  // A separating plane under each folded sash proves that the entire
  // leaf and both grips swing clear of the armour throughout the stroke.
  const point = new Vector3()
  function support(root, sign) {
    let extreme = -Infinity
    root.traverse((node) => {
      if (!node.isMesh) return
      const positions = node.geometry.attributes.position
      for (let i = 0; i < positions.count; i++) {
        point.fromBufferAttribute(positions, i).applyMatrix4(node.matrixWorld)
        extreme = Math.max(extreme, sign * (point.y + Math.abs(point.z)))
      }
    })
    return extreme
  }
  const edge = support(belt, 1)
  for (let i = 0; i <= 32; i++) {
    open(i / 32)
    cabin.updateMatrixWorld()
    for (const leaf of cabin.children) if (leaf.userData.casementAxis)
      assert.ok(-support(leaf, -1) > edge, leaf.name + ' catches the bridge armour')
  }
  const sight = new Raycaster()
  sight.far = 1.7
  const direction = new Vector3()
  for (const side of [-1, 1]) {
    const origin = eye(nav, side)
    for (let degrees = -72; degrees <= 72; degrees++) {
      const yaw = (degrees * Math.PI) / 180
      const aim = (pitch) =>
        direction.set(Math.sin(yaw), Math.tan(pitch), side * Math.cos(yaw)).normalize()
      assert.ok(aperture(side, origin, aim(0)), 'full horizontal sweep')
      // Find the last permissible ray on each side of the horizon.
      for (let limit of [-1.32, 0, 0.77]) {
        let edge = 0
        for (let i = 0; i < 16 && edge !== limit; i++) {
          const mid = (edge + limit) / 2
          if (aperture(side, origin, aim(mid))) edge = mid
          else limit = mid
        }
        sight.set(origin, aim(edge))
        const hit = sight.intersectObject(cabin, true)[0]
        if (hit) assert.fail(`${hit.object.parent.name} in rifle arc at ${degrees}°, pitch ${edge}`)
      }
    }
  }
  console.log('Both open windows clear the rifle at 145 bearings each.')
}
