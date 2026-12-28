import assert from 'node:assert/strict'
import { Group, PerspectiveCamera, Vector2 } from 'three'
import { bathroomDoors } from '../src/bathrooms.js'
import { Walk, canStand } from '../src/walk.js'

export function verifyBathrooms(nav, gltf) {
  const rooms = nav.passengerRooms
  assert.equal(rooms.length, 12)
  assert.equal(rooms.filter((r) => r.assignable).length, 10)
  assert.equal(
    rooms.reduce((sum, r) => sum + r.berths, 0),
    20,
  )
  assert.deepEqual(
    rooms.filter((r) => r.type === 'bathroom').map((r) => r.number),
    [5, 7],
  )
  assert.deepEqual(
    rooms.filter((r) => r.shower).map((r) => r.number),
    [7],
  )
  assert.deepEqual(
    nav.doors.map((d) => d.number),
    [5, 7],
  )
  for (const [i, room] of rooms.entries()) {
    assert.equal(room.id, 'cabin-' + String(i + 1).padStart(2, '0'))
    assert.equal(room.assignable, room.type === 'sleeping')
    assert.equal(room.berths, room.assignable ? 2 : 0)
  }
  const ship = new Group()
  for (const { extras, translation } of gltf.nodes) {
    if (!extras?.slidingDoor && !extras?.doorBolt) continue
    const node = new Group()
    node.position.fromArray(translation)
    node.userData = extras
    ship.add(node)
  }
  const controls = bathroomDoors(ship, nav)
  const camera = new PerspectiveCamera()
  const walk = Object.assign(Object.create(Walk.prototype), {
    nav,
    keys: new Set(),
    stick: new Vector2(),
    bob: 0,
    phase: 0,
    pitch: -0.15,
  })
  const advance = (frames, key) => {
    if (key) walk.keys.add(key)
    for (let i = 0; i < frames; i++) {
      controls.update(1 / 60, walk)
      walk.update(camera, 1 / 60)
      assert.ok(canStand(nav, walk.x, walk.y))
    }
    walk.keys.clear()
  }
  for (const d of nav.doors) {
    const x = d.station
    const side = x < 79 ? 1 : -1
    const id = 'cabin-' + String(d.number).padStart(2, '0')
    assert.ok(nav.electrical.fixtures.some((f) => f.id === id + '-wash' && f.circuit === id))
    const panel = ship.children.find((n) => n.userData.slidingDoor === d.number)
    const bolt = ship.children.find((n) => n.userData.doorBolt === d.number)
    const use = (verb) => {
      advance(1)
      const action = controls.focus(camera, walk)
      assert.ok(action?.label.startsWith(verb), verb)
      action.use()
    }
    Object.assign(walk, { x: x - 0.12, y: -0.15, yaw: Math.PI })
    use('Close ·')
    advance(60)
    assert.equal(d.open, 0)
    assert.ok(Math.abs(panel.position.x - (x - 125)) < 0.001)
    assert.ok(!canStand(nav, x, d.y))
    use('Open ·')
    advance(60)
    use('Close ·')
    advance(6)
    // Interrupt the closing panel with a person standing on the threshold.
    walk.y = d.y
    advance(60)
    assert.equal(d.open, 1)
    assert.ok(!controls.focus(camera, walk))
    advance(34, 'KeyW')
    walk.yaw = 0
    use('Close and latch')
    advance(60)
    assert.equal(d.open, 0)
    assert.ok(bolt.position.x - panel.position.x < -0.7)
    assert.ok(!controls.focus(camera, { ...walk, y: -0.15 }))
    for (const y of [-3.27, -4.69]) {
      walk.yaw = Math.PI
      advance(Math.round((walk.y - y) / 0.04), 'KeyW')
      walk.yaw = (side * Math.PI) / 2
      const start = walk.x
      advance(30, 'KeyW')
      assert.ok((walk.x - x) * side > 0.45 && (walk.x - x) * side < 0.81)
      advance(Math.round(Math.abs(start - walk.x) / 0.04), 'KeyS')
    }
    if (d.number === 7) {
      assert.ok(!canStand(nav, x + 0.98, -4.176))
      walk.yaw = Math.PI / 2
      advance(28, 'KeyW')
      assert.ok(walk.x > x + 0.94)
      advance(28, 'KeyS')
    }
    walk.yaw = 0
    advance(95, 'KeyW')
    assert.ok(walk.y < -1.94 && walk.y > -2.01)
    use('Unlatch and open')
    advance(60)
    advance(45, 'KeyW')
    assert.ok(walk.y > -1)
    // A location jump from a private room must release the bolt.
    walk.y = -2.82
    use('Close and latch')
    advance(60)
    Object.assign(walk, { y: -0.15, yaw: Math.PI })
    advance(20)
    use('Open ·')
    advance(60)
    assert.equal(d.open, 1)
  }
  console.log('Verified both WC doors, locks, clearances, fixture access, exits and 20 planned berths.')
}
