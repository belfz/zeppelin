import assert from 'node:assert/strict'
import { Group, PerspectiveCamera, Vector2 } from 'three'
import { roomDoors } from '../src/room-doors.js'
import { Walk, canStand, locationName } from '../src/walk.js'
import { floorMaterial } from '../src/footsteps.js'

export function verifyBathrooms(nav, gltf) {
  const rooms = nav.passengerRooms
  assert.equal(rooms.length, 12)
  assert.equal(rooms.filter((r) => r.assignable).length, 8)
  assert.equal(
    rooms.reduce((sum, r) => sum + r.berths, 0),
    16,
  )
  assert.deepEqual(
    rooms.filter((r) => r.type === 'bathroom').map((r) => r.number),
    [5, 6, 7, 8],
  )
  assert.deepEqual(
    rooms.filter((r) => r.shower).map((r) => r.number),
    [5, 6, 7, 8],
  )
  assert.deepEqual(
    nav.doors.map((d) => d.number),
    rooms.map((r) => r.number),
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
  const controls = roomDoors(ship, nav)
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
  const title = (number) =>
    (rooms[number - 1].assignable ? 'Cabin ' : 'WC ') + String(number).padStart(2, '0')
  for (const d of nav.doors) {
    const x = d.station
    const bank = Math.sign(d.y)
    const inward = bank > 0 ? 0 : Math.PI
    const outward = Math.PI - inward
    const side = x < 79 ? 1 : -1
    const id = 'cabin-' + String(d.number).padStart(2, '0')
    assert.ok(nav.electrical.fixtures.some((f) => f.id === id + '-wash' && f.circuit === id))
    const panel = ship.children.find((n) => n.userData.slidingDoor === d.number)
    const bolt = ship.children.find((n) => n.userData.doorBolt === d.number)
    const use = (verb) => {
      advance(1)
      const action = controls.focus(camera, walk)
      assert.ok(action?.label.startsWith(verb), verb)
      assert.ok(action.label.endsWith(title(d.number)))
      action.use()
    }
    Object.assign(walk, { x: x - 0.12, y: bank * 0.15, yaw: inward })
    assert.equal(floorMaterial(walk), 'carpet')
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
    assert.equal(floorMaterial(walk), rooms[d.number - 1].assignable ? 'carpet' : 'linoleum')
    walk.yaw = outward
    use('Close and latch')
    advance(60)
    assert.equal(d.open, 0)
    assert.ok(bolt.position.x - panel.position.x < -0.7)
    // From the aisle the opposite door is usable. Facing this one, the bolt blocks access.
    const observer = { ...walk, y: bank * 0.15 }
    const opposite = nav.doors.find((other) => other.station === x && other.y === -d.y)
    assert.ok(controls.focus(camera, observer)?.label.endsWith(title(opposite.number)))
    camera.rotation.set(walk.pitch, -inward, 0, 'YXZ')
    assert.ok(!controls.focus(camera, observer))
    if (rooms[d.number - 1].assignable) {
      assert.equal(locationName(walk.x, walk.y), title(d.number))
      if (d.number === 1) {
        walk.go('Cabin 01')
        assert.ok(canStand(nav, walk.x, walk.y), 'Jump clears the closed panel')
      }
    } else {
      for (const depth of [3.27, 4.69]) {
        walk.yaw = inward
        advance(Math.round((depth - bank * walk.y) / 0.04), 'KeyW')
        walk.yaw = (side * Math.PI) / 2
        const start = walk.x
        advance(30, 'KeyW')
        assert.ok((walk.x - x) * side > 0.45 && (walk.x - x) * side < 0.81)
        advance(Math.round(Math.abs(start - walk.x) / 0.04), 'KeyS')
      }
      // Cross the threshold of the shower on the outer wall.
      assert.ok(!canStand(nav, x - side * 0.98, bank * 4.176))
      walk.yaw = (-side * Math.PI) / 2
      advance(28, 'KeyW')
      assert.ok((x - walk.x) * side > 0.94)
      assert.equal(locationName(walk.x, walk.y), 'Bathroom 0' + d.number)
      advance(28, 'KeyS')
    }
    walk.yaw = outward
    advance(95, 'KeyW')
    assert.ok(bank * walk.y > 1.94 && bank * walk.y < 2.01)
    use('Unlatch and open')
    advance(60)
    advance(45, 'KeyW')
    assert.ok(bank * walk.y < 1)
    // A location jump from a private room must release the bolt.
    walk.y = bank * 2.82
    use('Close and latch')
    advance(60)
    if (d.number === 12) {
      // The galley overlaps Cabin 12 in plan, one deck below it.
      const below = { ...walk, level: 'galley' }
      assert.equal(controls.focus(camera, below), undefined)
      controls.update(0.2, below)
      assert.ok(bolt.position.x - panel.position.x > -0.52)
    }
    Object.assign(walk, { y: bank * 0.15, yaw: inward })
    advance(20)
    use('Open ·')
    if (d.number === 12) {
      // Jump downstairs mid-stroke. Someone beneath the panel cannot stop it.
      const below = { ...walk, x: x + 0.8, y: 1.96, level: 'galley' }
      for (let frame = 0; frame < 60; frame++) controls.update(1 / 60, below)
      assert.equal(d.open, 1)
    }
    advance(60)
    assert.equal(d.open, 1)
  }
  console.log('Verified 12 sliding doors, locks, exits, four showers and 16 berths.')
}
