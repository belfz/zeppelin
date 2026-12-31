// Validate both the Blender export and the traffic actually placed in the
// scene. Motion derives from voyage seconds, including immediately on load.
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { gunzipSync } from 'node:zlib'
import * as T from 'three'
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js'
import { crossings, sailings, wayside, wakePlan } from '../src/passage/wayside.js'
import { rollingStock } from '../src/passage/rolling-stock.js'
import { paddleAngle } from '../src/passage/running-gear.js'
import { goodsTrain } from '../src/passage/depot.js'
import { yardKit } from '../src/passage/port-art.js'
import { advance, prepared, terrain } from './dispatch-fixture.mjs'
import { flyDeparture } from './departure-fixture.mjs'
import { record, restore } from './drop-fixture.mjs'

// The GPU draws only the outside. Weld the copies at hard normals in
// the export and account for each directed edge against its opposite.
// Vertices on two different moving parts must never close each other.
function verifyShell({ geometry, name }) {
  const { position, _stroke, _pin } = geometry.attributes
  const points = new Map()
  const ids = Array.from({ length: position.count }, (_, i) => {
    const key = [
      position.getX(i),
      position.getY(i),
      position.getZ(i),
      _stroke.getX(i),
      _pin.getX(i),
    ].join()
    if (!points.has(key)) points.set(key, points.size)
    return points.get(key)
  })
  const balance = new Map()
  const indices = geometry.index.array
  for (let i = 0; i < indices.length; i++) {
    const a = ids[indices[i]]
    const b = ids[indices[i % 3 === 2 ? i - 2 : i + 1]]
    const edge = Math.min(a, b) * points.size + Math.max(a, b)
    balance.set(edge, (balance.get(edge) || 0) + Math.sign(a - b))
  }
  assert.ok(
    [...balance.values()].every((value) => value === 0),
    name + ' has an open edge',
  )
}

const raw = gunzipSync(readFileSync('public/traffic.bin'))
const { scene } = await new GLTFLoader().parseAsync(new Uint8Array(raw).buffer, '')
const bodies = ['Coach', 'Locomotive', 'Packet', 'Lorry', 'Trolley', 'Van', 'Tanker']
const strokes = new Set()
const wheels = new Set()
for (const name of bodies) {
  const part = scene.getObjectByName(name)
  assert.ok(part?.isMesh)
  assert.equal(part.children.length, 1)
  assert.equal(part.children[0].name, name + 'Fittings')
  for (const node of [part, ...part.children]) {
    verifyShell(node)
    const a = node.geometry.attributes
    for (const key of ['_stroke', '_pin', '_finish', 'normal', 'color']) {
      assert.equal(a[key].count, a.position.count)
      assert.ok(a[key].array.every(Number.isFinite))
    }
    assert.equal(a.color.itemSize, 4)
    let darkest = 1
    for (let i = 0; i < a.color.count; i++) darkest = Math.min(darkest, a.color.getW(i))
    assert.ok(darkest < 0.94)
    const finish = a._finish.array
    assert.ok(finish.every((i) => Number.isInteger(i) && i >= 0 && i <= 6))
    for (let i = 0; i < a._stroke.count; i++) {
      const n = a._stroke.getX(i)
      strokes.add(n)
      if (n === 1) wheels.add(a._pin.getX(i).toFixed(2))
    }
  }
  const { min, max } = part.geometry.boundingBox
  if (name === 'Packet') {
    assert.ok(max.x < wakePlan.length / 2 - wakePlan.astern && min.x > -wakePlan.astern)
    assert.ok(Math.max(max.z, -min.z) < wakePlan.width / 2)
    assert.ok(min.y < 0 && max.y > 22)
  } else {
    const rail = ['Locomotive', 'Coach', 'Van', 'Tanker'].includes(name)
    assert.ok(Math.abs(min.y - (rail ? 0.225 : 0)) < 0.035, name)
  }
}
assert.deepEqual([...strokes].sort(), [0, 1, 2, 3, 4, 5, 6])
assert.deepEqual([...wheels].sort(), ['-10.05', '-3.60', '-5.75', '-7.90'])

const here = new T.Group()
const shared = {
  landmarks: { value: new T.Vector2(1, 1) },
  keelTurn: { value: new T.Vector2() },
  bridge: { value: new T.Vector4() },
  span: { value: new T.Vector4() },
  packet: { value: new T.Vector4() },
}
const fleet = rollingStock(scene, shared)
const update = wayside(here, shared, fleet)
const ship = { s: 0, t: 0, altitude: 300 }
function near(a, b, tolerance = 0.00001) {
  assert.ok(Math.abs(a - b) < tolerance, a + ' ≠ ' + b)
}
function snapshot(time) {
  update(ship, time)
  const frame = []
  here.traverseVisible((obj) => {
    frame.push(obj.name, ...obj.position, ...obj.quaternion)
    const uniforms = obj.material?.uniforms
    if (uniforms?.orbit)
      frame.push(...uniforms.portals.value, uniforms.age.value, ...uniforms.orbit.value)
  })
  if (shared.bridge.value.x !== -1e6)
    frame.push(
      ...shared.bridge.value,
      ...shared.span.value,
      fleet.rig.advance.value,
      ...fleet.rig.tunnel.value,
    )
  if (shared.packet.value.x !== -1e6)
    frame.push(...shared.packet.value, ...shared.keelTurn.value, fleet.rig.paddle.value)
  return frame
}
function replay(when) {
  const original = snapshot(when)
  assert.deepEqual(original, snapshot(when))
  snapshot(when + 1981)
  assert.deepEqual(original, snapshot(when))
}

for (const [i, [s, t, k, h, left, right]] of crossings.entries()) {
  Object.assign(ship, { s, t, altitude: h + 175 })
  const speed = 13 + i * 1.52
  const length = (right - left) * Math.hypot(1, k) + 72
  const start = (length * 0.57 - 137 * i) / speed
  const engine = update(ship, start)
  assert.equal(engine.index, i)
  const train = engine.train
  const head = train.getObjectByName('Locomotive')
  assert.equal(head.material.side, T.FrontSide)
  assert.equal(head.count, 1)
  assert.equal(train.getObjectByName('Coach').count + train.getObjectByName('Van').count, 10)
  const smoke = train.children.find((o) => o.material?.uniforms?.orbit)
  assert.equal(smoke.material.uniforms.portals, fleet.rig.tunnel)
  assert.equal(smoke.position.x, 0)
  near(smoke.position.y, head.geometry.boundingBox.max.y, 0.02)
  // No track floats over a cut, no part of the track enters the hill
  // before the dark portal lining, and the rear of the lining is buried.
  const scale = Math.hypot(k, 1)
  const [a, b] = fleet.rig.tunnel.value
  for (const [gate, sign] of [
    [a, -1],
    [b, 1],
  ]) {
    const x = train.position.x + gate
    const rise = (d, z) => {
      const along = x + d * sign
      return terrain.elevation(s + (k * along - z) / scale, t + (along + k * z) / scale) - h
    }
    for (const z of [-2.2, 0, 2.2]) {
      assert.ok(rise(0, z) < -1)
      assert.ok(rise(12, z) < 0)
      assert.ok(rise(125, z) > 10)
    }
    for (const z of [-8.5, 8.5]) {
      for (let j = 0; j <= 15; j++) assert.ok(rise(-j, z) > -22)
    }
  }
  // Inspect the water below every pier, including the two shallower
  // footings outside the centre of the first channel.
  const [first, step] = [shared.span.value.z, shared.span.value.w]
  let wet = 0
  for (let v = first; v < right; v += step) {
    const depth = h - terrain.elevation(s + k * v, t + v)
    assert.ok(depth < 57)
    if (terrain.waterline(s + k * v, t + v) < 0) {
      assert.ok(depth > 41.8 && depth < 46.1)
      wet++
    }
  }
  assert.ok(wet > 0)
  const x = train.position.x,
    travel = fleet.rig.advance.value
  for (const pace of [1, 20]) {
    update(ship, start + pace / 60)
    near(train.position.x - x, (speed * pace) / 60)
    near(fleet.rig.advance.value - travel, (speed * pace) / 60)
    replay(start + pace)
  }
  // At both sides of the wrap the whole train is behind its portal.
  const cycle = (length + 410 - 137 * i) / speed
  update(ship, cycle - 0.01)
  assert.ok(fleet.rig.tunnel.value.y < -230)
  update(ship, cycle + 0.01)
  assert.ok(fleet.rig.tunnel.value.x > 3)
}

for (const [i, [s, t, x, z, h]] of sailings.entries()) {
  const phase = paddleAngle(x, z)
  Object.assign(ship, { s, t, altitude: h + 165 })
  for (const theta of [0, 0.063, 0.723, 1.395, 2.52, 4.2, 5.235, 6.278]) {
    const when = ((theta + 4 * Math.PI - 1.79 - i * 1.6) * x) / 10.4
    update(ship, when)
    const boat = here.getObjectByName('Lake packet ' + (i + 1))
    const [u, v, a, b] = shared.packet.value
    near(u, s + x * Math.cos(theta))
    near(v, t + z * Math.sin(theta))
    const velocity = Math.hypot(x * Math.sin(theta), z * Math.cos(theta))
    near(shared.keelTurn.value.y, velocity / x)
    near(shared.keelTurn.value.x, (x * z) / velocity ** 3)
    near(boat.position.y, h - ship.altitude)
    near(boat.position.x + u, s)
    near(boat.position.z + v, t)
    const driver = boat.children.find((c) => c.material?.uniforms?.orbit)
    near(driver.position.x, -8.9)
    near(driver.position.y, 22.4)
    for (const pace of [1, 20]) {
      update(ship, when + pace / 60)
      const deltaX = shared.packet.value.x - u,
        deltaZ = shared.packet.value.y - v
      const length = Math.hypot(deltaX, deltaZ)
      near((deltaX * a + deltaZ * b) / length, 1, 0.00004)
      const d = phase(theta) - phase(theta + (pace * 10.4) / (60 * x))
      near(Math.atan2(Math.sin(d), Math.cos(d)) * 3.65, length, 0.023)
    }
    replay(when)
  }
}

// The last 3.2 km of travel is an extension outside the old draw
// limits. Shadows, sprites, wake, bridge and moving bodies share coverage.
for (const [actor, s, t, range, component] of [
  ['Mountain railway 1', crossings[0][0], crossings[0][1], 12300, 'x'],
  ['Lake packet 1', sailings[0][0], sailings[0][1], 13500 + sailings[0][2], 'y'],
]) {
  const group = here.getObjectByName(actor)
  for (const direction of [-1, 1]) {
    for (let i = 0; i <= 32; i++) {
      update({ s: s + (range + 100 * i) * direction, t, altitude: 1234 }, 226)
      assert.equal(group.visible, i < 32)
      if (i < 32) near(shared.landmarks.value[component], 1 - (i / 32) ** 2 * (3 - (2 * i) / 32))
    }
  }
}

// A lens change or a previous view beyond the fade limit must not
// suppress the fittings on the first frame back through the binoculars.
const camera = new T.PerspectiveCamera(69, 1, 0.05, 16000)
const platform = new T.Group()
platform.add(camera)
here.updateMatrixWorld(true)
let tested = 0
here.traverse((node) => {
  if (!node.isInstancedMesh || !node.userData.fitting) return
  const sphere = node.boundingSphere.clone().applyMatrix4(node.matrixWorld)
  const body = node.parent.getObjectByName(node.name.replace('Fittings', ''))
  const n = body.count
  function aim(range, zoom, expected) {
    platform.position.copy(sphere.center)
    platform.position.z += range
    platform.updateMatrixWorld()
    camera.zoom = zoom
    camera.updateProjectionMatrix()
    node.onBeforeRender(null, here, camera)
    assert.equal(body.count, n)
    assert.equal(node.count, expected)
  }
  aim(1500, 1, 0)
  aim(1500, 7, n)
  aim(1500, 1, 0)
  aim(60, 1, n)
  tested++
})
assert.equal(tested, 3 * crossings.length + sailings.length)

// Fly a quiet departure. Stop near Seeburg's boat and the first train,
// then compare the real, decoded flight with the uninterrupted simulation.
const run = prepared({ scenario: 'quiet', skySeed: 1936, utcMs: Date.UTC(1936, 5, 1, 7) })
flyDeparture(run)
function pose(trip) {
  const { s, t, altitude } = trip.ship
  Object.assign(ship, { s, t, altitude })
  return snapshot(trip.elapsed)
}
for (const [chainage, actor] of [
  [10200, 'Lake packet 1'],
  [36900, 'Mountain express 1'],
]) {
  run.setCompression(20)
  while (run.ship.s < chainage && run.realSeconds < 280 && !run.paused) advance(run, 0.1)
  assert.ok(Math.abs(run.ship.s - chainage) < 100)
  for (const speed of [1, 20]) {
    run.setCompression(speed)
    const start = pose(run)
    assert.ok(start.includes(actor))
    const copy = restore(record(run))
    run.pause(true)
    advance(run, 2)
    assert.deepEqual(pose(run), start)
    run.pause(false)
    copy.pause(false)
    assert.deepEqual(pose(copy), start)
    for (let i = 0; i < 60; i++) {
      advance(run, 1 / 60)
      advance(copy, 1 / 60)
      assert.deepEqual(pose(copy), pose(run))
    }
    assert.notDeepEqual(pose(run), start)
  }
}

for (const side of [-1, 1]) {
  const apron = new T.Group()
  const kit = yardKit(apron)
  goodsTrain(kit, side, apron, fleet, [[33.5, -0.5, -74.14 * side]], [[42, -0.5, -74.14 * side]])
  kit.finish()
  for (const name of ['Lorry', 'Van', 'Trolley', 'Tanker']) {
    const mesh = apron.getObjectByName(name)
    assert.equal(mesh.instanceColor.getZ(0), 2)
    mesh.computeBoundingBox()
    const { min, max } = mesh.boundingBox
    assert.ok(min.z > 60 || max.z < -60)
    if (name === 'Van' || name === 'Tanker') near(min.y, -0.14, 0.039)
    else near(min.y, -0.5, 0.018)
  }
}
console.log(
  'Checked seven Blender bodies, all four trains and five packet circuits, linked wheels, ground contacts, pause, replay and 1×/20× motion.',
)
