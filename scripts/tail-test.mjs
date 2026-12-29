import assert from 'node:assert/strict'
import { Group, Vector3 } from 'three'
import { bridgeRig } from '../src/passage/helm.js'
import { equip, fly, hold, winds } from '../src/passage/airship.js'

export function verifyTail(nav, gltf, glb) {
  const ship = new Group()
  const leaves = []
  const bin = glb.byteOffset + 28 + glb.readUInt32LE(12)
  for (const n of gltf.nodes) {
    if (!n.extras?.tailSurface && !n.extras?.controlAxis) continue
    const node = new Group()
    node.name = n.name.replaceAll(' ', '_')
    node.userData = n.extras
    node.position.fromArray(n.translation)
    ship.add(node)
    if (!n.extras.tailSurface) continue
    assert.ok(!n.rotation && !n.scale && !n.matrix)
    assert.equal(node.position.x, 105.5)
    assert.ok(Math.abs(Math.hypot(node.position.y, node.position.z) - 9.32) < 1e-4)
    const points = gltf.meshes[n.mesh].primitives.map((p) => {
      const a = gltf.accessors[p.attributes.POSITION],
        v = gltf.bufferViews[a.bufferView]
      assert.equal(a.componentType, 5126)
      assert.ok(!v.byteStride || v.byteStride === 12)
      return new Float32Array(glb.buffer, bin + (a.byteOffset || 0) + (v.byteOffset || 0), 3 * a.count)
    })
    leaves.push({ node, points })
  }
  assert.deepEqual(leaves.map(({ node }) => node.name).sort(), [
    'Tail_Lower_rudder',
    'Tail_Port_elevator',
    'Tail_Starboard_elevator',
    'Tail_Upper_rudder',
  ])
  const rig = bridgeRig(ship)
  const tip = new Vector3()
  let margin = Infinity
  for (const sign of [-1, -0.5, 0, 0.5, 1]) {
    const a = equip({ s: 0, t: 0, heading: 90, altitude: 1700 })
    rig({ ...a, turn: sign * 4.6, climb: sign * 5 })
    for (const { node, points } of leaves) {
      const rudder = node.userData.tailSurface === 'rudder'
      tip.set(7.5, 0, 0).applyQuaternion(node.quaternion)
      assert.ok(
        Math.abs(
          (rudder ? -tip.z : tip.y) - 7.5 * Math.sin((sign * (rudder ? 24 : 22) * Math.PI) / 180),
        ) < 1e-6,
      )
      for (const xyz of points) {
        for (let i = 0; i < xyz.length; i += 3) {
          tip.fromArray(xyz, i).applyQuaternion(node.quaternion).add(node.position)
          const x = tip.x + 125,
            j = Math.floor(x)
          const skin = nav.hull[j] * (1 - (x - j)) + nav.hull[j + 1] * (x - j)
          margin = Math.min(margin, Math.hypot(tip.y, tip.z) - skin)
          assert.ok(Math.abs(rudder ? tip.y : tip.z) > 9.35)
        }
      }
    }
  }
  assert.ok(margin > 0.25, 'moving surface enters envelope')
  for (const rate of [1, 20]) {
    const a = equip({ s: 0, t: 0, heading: 30, altitude: 1700 })
    rig(a)
    for (const [steer, lift] of [
      [0, 0],
      [1, 1],
      [-1, -1],
      [0, 0],
      [1, 0],
      [0, 1],
      [0, 0],
    ]) {
      for (let i = 0; i < 280; i++) {
        fly(a, { steer, lift }, winds.calm, 1 / 60, rate / 60)
        const was = leaves.map(({ node }) => node.quaternion.clone())
        rig(a)
        for (const [j, { node }] of leaves.entries()) {
          assert.ok(was[j].angleTo(node.quaternion) < 0.026)
          const deflection = node.userData.tailSurface === 'rudder' ? node.rotation.y : node.rotation.z
          if (i === 279)
            assert.ok(
              Math.abs(
                deflection -
                  ((node.userData.tailSurface === 'rudder' ? steer * 24 : lift * 22) * Math.PI) / 180,
              ) < 0.001,
            )
        }
      }
    }
    hold(a, 'heading', true, a.heading - 30)
    hold(a, 'altitude', true, a.altitude + 100)
    for (let i = 0; i < 40; i++) fly(a, {}, winds.calm, 1 / 60, rate / 60)
    rig(a)
    for (const { node } of leaves)
      assert.ok(node.userData.tailSurface === 'rudder' ? node.rotation.y < -0.2 : node.rotation.z > 0.08)
    const saved = JSON.stringify(a)
    const expected = leaves.map(({ node }) => node.quaternion.clone())
    rig(null)
    for (const { node } of leaves) assert.equal(node.rotation.y + node.rotation.z, 0)
    rig(JSON.parse(saved))
    for (const [i, { node }] of leaves.entries()) assert.ok(expected[i].equals(node.quaternion))
  }
  console.log(
    'Tail · four hinged surfaces, gyropilot, helm, restore, minimum hull clearance',
    margin.toFixed(3),
    'm',
  )
}
