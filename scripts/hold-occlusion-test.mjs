import assert from 'node:assert/strict'
import * as T from 'three'
import { boarding } from '../src/boarding.js'
import { holdOcclusion, movingHoldPart } from '../src/hold-occlusion.js'

export function verifyHoldOcclusion(nav, gltf, data) {
  const ship = new T.Group(),
    blockers = new T.Scene()
  const opaque = new T.MeshBasicMaterial({ side: T.DoubleSide })
  const parts = {}
  // Use the Blender pivots and both layers of each opening. The sky depth
  // pass runs in ship coordinates even if the ship is pitched and moving.
  ship.position.set(200, 320, -100)
  ship.rotation.set(0.03, 1.2, -0.06)
  for (const n of gltf.nodes) {
    const key = n.extras?.accessPart || n.extras?.scoutPart
    if (!key) continue
    const root = new T.Group()
    parts[key] = root
    root.userData = n.extras
    if (n.translation) root.position.fromArray(n.translation)
    if (n.rotation) root.quaternion.fromArray(n.rotation)
    if (n.scale) root.scale.fromArray(n.scale)
    ship.add(root)
    if (!/^(deck|shell|S04 cover |freight linen)/.test(key)) continue
    assert.ok(movingHoldPart(root), key)
    for (const primitive of gltf.meshes[n.mesh].primitives) {
      const geometry = new T.BufferGeometry()
      geometry.setAttribute('position', new T.BufferAttribute(data(primitive.attributes.POSITION), 3))
      geometry.setIndex(new T.BufferAttribute(data(primitive.indices), 1))
      root.add(new T.Mesh(geometry, opaque))
    }
  }
  for (const key of ['S04 safety rail', 'S04 trolley', 'S04 block', 'airframe'])
    assert.ok(movingHoldPart(parts[key]), key)
  assert.ok(!movingHoldPart(parts['S04 hatch surround']))
  const hold = holdOcclusion(ship, blockers, opaque)
  const { update, uniforms } = hold
  assert.equal(blockers.children.length, 7)
  const doors = uniforms.holdDoors.value,
    trolley = uniforms.holdTrolley.value
  const access = boarding(ship, structuredClone(nav), { geometryChanged() {} })
  function sealed(x, z, closed) {
    blockers.updateMatrixWorld(true)
    const ray = new T.Raycaster(new T.Vector3(x, -14, z), new T.Vector3(0, -1, 0))
    const hits = ray.intersectObjects(blockers.children.filter((node) => node.visible))
    assert.equal(
      hits.some(({ point }) => point.y > -17),
      closed,
      'deck plates',
    )
    assert.equal(
      hits.some(({ point }) => point.y < -18),
      closed,
      'outer shell',
    )
  }

  update()
  const initial = hold.revision
  sealed(1.3, -4.4, true)
  access.freightDoor(0.625)
  assert.equal(update(), false)
  assert.equal(hold.revision, initial)
  assert.ok(Math.abs(doors.x - 0.5) < 1e-5 && doors.w === 1)
  sealed(1.3, -4.4, true)
  access.freightDoor(1)
  assert.equal(update(), true)
  assert.equal(hold.revision, initial + 1)
  sealed(1.3, -4.4, false)
  access.tackle({ x: 120.5, y: -3.46, hook: -13.1 })
  assert.equal(update(), false)
  assert.equal(hold.revision, initial + 1)
  assert.deepEqual(trolley.toArray().slice(0, 3), [-4.5, -11.18, 3.46])
  access.freightDoor(0.9)
  assert.equal(update(), true)
  sealed(1.3, -4.4, true)
  access.freightDoor(0)
  assert.equal(update(), false)
  assert.equal(doors.w, 0)
  assert.ok(access.apply(true, 5, { x: 60, y: 0 }))
  assert.equal(update(), true)
  sealed(1.3, -4.4, false)
  assert.ok(access.apply(false, 5, { x: 60, y: 0 }))
  assert.equal(update(), true)
  sealed(1.3, -4.4, true)

  sealed(18.35, 1.3, true)
  const { airframe } = parts
  assert.ok(Math.abs(doors.z - nav.scout.parked) < 1e-5)
  airframe.removeFromParent()
  assert.equal(update(), false)
  assert.ok(doors.z < -30)
  ship.add(airframe)
  // Reproduce the two symmetric leaves of scout-rig.js at each end.
  for (const open of [1, 0]) {
    for (const k of [-1, 1]) {
      const slab = parts['deck' + k]
      slab.position.x = 18 + k * (2 + 4.13 * open)
      slab.position.y = -16.13 - 0.34 * open
      parts['shell' + k].rotation.x = k * 1.67 * open
    }
    assert.equal(update(), true)
    assert.ok(Math.abs(doors.y - open) < 1e-5)
    sealed(18.35, 1.3, !open)
    airframe.position.y = nav.scout.parked - open * nav.scout.drop
    assert.equal(update(), false)
    assert.equal(doors.z < -30, !!open)
  }
  console.log('Verified S04 and Scout apertures, live trolley and Lark shadow removal.')
}
