import assert from 'node:assert/strict'
import { Group, PerspectiveCamera, Vector2 } from 'three'
import { roomDoors } from '../src/room-doors.js'
import { Walk, canStand, locationName } from '../src/walk.js'
import { floorMaterial } from '../src/footsteps.js'
import { Circuits } from '../src/circuits.js'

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
  const camera = new PerspectiveCamera()
  const walk = Object.assign(Object.create(Walk.prototype), {
    nav,
    keys: new Set(),
    stick: new Vector2(),
    bob: 0,
    phase: 0,
    pitch: -0.15,
  })
  const lights = new Circuits(nav.electrical)
  const controls = roomDoors(ship, nav, walk)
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
  // The door physically latches after moving the captain into the aisle.
  const occupied = () => nav.doors.filter((d) => d.occupied).map((d) => d.number)
  const berth = nav.doors[0]
  lights.toggle('dining')
  lights.setLevel('instruments', 0.24)
  const prepared = lights.toJSON()
  lights.toggle('lounge')
  lights.setMaster(false)
  walk.go('Cabin 01')
  controls.setPassengers(8)
  lights.prepareLounge()
  assert.deepEqual(lights.toJSON(), prepared)
  assert.deepEqual(occupied(), [1, 2, 3, 4])
  assert.equal(walk.y, 0)
  assert.equal(walk.x, berth.station)
  assert.equal(walk.stopPoint('Cabin 01'), null)
  assert.equal(walk.vacantCabin.name, 'Cabin 09')
  walk.go('Cabin 01')
  assert.equal(walk.y, 0)
  advance(90, 'KeyW')
  assert.ok(walk.y > -1.21 && controls.focus(camera, walk).occupied)
  assert.equal(lights.level('lounge'), 1)
  lights.toggle('lounge')
  assert.equal(lights.level('lounge'), 0)
  lights.setMaster(false)
  lights.setMaster(true)
  assert.equal(lights.level('lounge'), 0)
  lights.toggle('lounge')
  lights.setMaster(false)
  assert.equal(lights.level('lounge'), 0)
  assert.equal(lights.setting('lounge'), 1)
  assert.equal(lights.level('instruments'), 0.24)
  lights.toggle('lounge')
  assert.equal(lights.setting('lounge'), 0)
  lights.setMaster(true)
  assert.equal(lights.level('lounge'), 0)
  lights.blackout(true)
  lights.toggle('lounge')
  assert.equal(lights.level('lounge'), 0)
  lights.blackout(false)
  assert.equal(lights.level('lounge'), 0)
  lights.setMaster(false)
  const saved = { doors: controls.snapshot(), lights: lights.toJSON() }
  controls.setPassengers(0)
  advance(60)
  lights.prepareLounge()
  assert.equal(lights.level('lounge'), 1)
  controls.restore(saved.doors)
  lights.restore(saved.lights)
  controls.setPassengers(8)
  advance(60)
  assert.deepEqual(controls.snapshot(), saved.doors)
  assert.deepEqual(lights.toJSON(), saved.lights)
  assert.equal(lights.level('lounge'), 0)
  assert.throws(() => controls.setPassengers(17), RangeError)
  assert.deepEqual(occupied(), [1, 2, 3, 4])
  // A new boarding must clear a doorway without moving a captain below.
  const aft = nav.doors[8]
  Object.assign(walk, { x: aft.station, y: aft.y })
  controls.setPassengers(9)
  assert.deepEqual(occupied(), [1, 2, 3, 4, 9])
  assert.equal(walk.y, 0)
  walk.go('Cabin 10')
  assert.equal(locationName(walk.x, walk.y), 'Cabin 10')
  Object.assign(walk, { x: nav.doors[11].station, y: 3, level: 'galley' })
  controls.setPassengers(16)
  assert.equal(walk.level, 'galley')
  assert.deepEqual(occupied(), [1, 2, 3, 4, 9, 10, 11, 12])
  assert.equal(walk.vacantCabin, undefined)
  for (const d of nav.doors) {
    assert.equal(d.open, d.occupied ? 0 : 1)
    assert.equal(canStand(nav, d.station, Math.sign(d.y) * 2.85), !d.occupied)
  }
  walk.go('Cabins')
  advance(600, 'KeyW')
  assert.ok(walk.x > 90)
  controls.setPassengers(0)
  advance(60)
  assert.ok(nav.doors.every((d) => d.open === 1 && !d.occupied))
  assert.equal(walk.vacantCabin.name, 'Cabin 01')
  lights.setMaster(true)
  assert.equal(lights.level('lounge'), 0)
  lights.toggle('lounge')
  assert.equal(lights.level('lounge'), 1)
  console.log('Verified 12 sliding doors, four showers, 16 berths, passenger privacy and lounge power.')
}
