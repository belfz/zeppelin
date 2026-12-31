import assert from 'node:assert/strict'
import { Group, OrthographicCamera, Vector3 } from 'three'
import { canStand, helmPosition } from '../src/walk.js'
import { attitude } from '../src/ship-shadows.js'
import { deg, route } from '../src/passage/route.js'
import { stationLimits } from '../src/passage/drop/station.js'
import { alignSight, sightLine } from '../src/passage/drop/sight-line.js'
import { periscope } from '../src/passage/drop/periscope.js'
import { fitEquipment } from '../src/passage/fitting.js'
import { settle } from '../src/passage/settlement.js'
import { advance, nav, prepared } from './dispatch-fixture.mjs'
import { consignment, record, restore, tamper } from './drop-fixture.mjs'
import { flyToMast, sendCase } from './tally-fixture.mjs'
import { approach, carrier } from './sight-fixture.mjs'

const old = carrier({ sight: false })
assert.equal(restore(record(old)).upgrades.sight, undefined)
const fitted = carrier({ grade: 2 })
assert.equal(fitted.balance, 40)
assert.ok(fitEquipment(fitted, 'sight'))
assert.deepEqual(restore(record(fitted, 'port')).upgrades, fitted.upgrades)
for (const corrupt of [
  (s) => (s.upgrades.sight.price = 0),
  (s) => (s.upgrades.sight.port = 'valdora'),
  (s) => (s.upgrades.sight.after = s.receipts[0].id),
  (s) => (s.upgrades.sight = s.upgrades.boreas[0]),
  (s) => (s.upgrades.sight = null),
  (s) => delete s.upgrades.sight,
])
  tamper(fitted, corrupt)

// The fitting and collision surface move together across purchase,
// repeated visits, swapping save files and returning to the viewer.
const ship = new Group()
const bridge = structuredClone(nav.bridge)
const cabin = { bridge }
const mount = periscope({
  ship,
  nav: cabin,
  prepareInstrument() {},
  deckLighting: { geometryChanged() {} },
})
mount(old)
assert.equal(ship.children.length, 0)
const buyer = { onBridge: true, x: 40.37, y: 0.61 }
assert.ok(canStand(cabin, buyer.x, buyer.y, true))
mount(fitted, buyer)
assert.ok(canStand(cabin, buyer.x, buyer.y, true))
mount(fitted)
assert.equal(ship.children.length, 1)
const [scope] = ship.children
assert.equal(scope.position.y, bridge.floor)
assert.ok(-scope.position.z > helmPosition.y)
assert.ok(!canStand(cabin, scope.position.x + 125, -scope.position.z, true))
for (let x = helmPosition.x; x < bridge.ladder; x += 0.05)
  assert.ok(canStand(cabin, x, helmPosition.y, true))
mount(old)
assert.equal(ship.children.length, 0)
assert.deepEqual(bridge.walls, nav.bridge.walls)
mount(fitted)
assert.equal(ship.children[0], scope)
mount(null)
assert.deepEqual(bridge.walls, nav.bridge.walls)

const near = (x, y) => assert.ok(Math.abs(x - y) < 1e-8, x + ' differs from ' + y)
const ground = new Group()
const camera = new OrthographicCamera(-1, 1, 1, -1, 0, 8000)
ground.add(camera)
function project(r) {
  const frame = sightLine(r)
  const { ship: a } = r
  ground.quaternion.copy(attitude(a))
  ground.rotateY((a.heading - route.course) * deg)
  alignSight(camera, a, frame)
  ground.updateMatrixWorld()
  // Start with the actual ship-local opening rather than re-evaluating
  // the station equations. A hull-centred or banked view fails here.
  const [x, y, z] = r.delivery.hatch
  const centre = new Vector3(x - 125, z, -y).project(camera)
  near(centre.x, 0)
  near(centre.y, 0)
  const { site } = r.job
  for (const height of [-140, -960]) {
    const target = new Vector3(a.s - site.s, height, a.t - site.t)
      .applyMatrix4(ground.matrixWorld)
      .project(camera)
    near(target.x, frame.right)
    near(target.y, -frame.down)
    near(Math.hypot(target.x, target.y) * frame.radius, r.station.range)
  }
  return frame
}
for (const key of ['valley', 'alpine', 'ridge']) {
  const r = approach({ key, ds: -17, dt: 5 })
  for (const heading of [0, 90, 137.4, 180, 270, 359.9]) {
    for (const [pitch, roll] of [
      [0, 0],
      [4.5, -6.7],
      [-7, 5],
    ]) {
      Object.assign(r.ship, { heading, pitch, roll })
      project(r)
    }
  }
  const { site } = r.job
  for (const heading of [90, 270]) {
    Object.assign(r.ship, { heading, pitch: 6, roll: -4 })
    const sign = heading === 90 ? 1 : -1
    for (const delta of [-0.001, 0, 0.001]) {
      const { hatch } = r.station
      r.ship.s += site.s - hatch.s
      r.ship.t += site.t - hatch.t + sign * (site.radius + delta)
      const frame = project(r)
      near(frame.right * frame.radius, -site.radius - delta)
      near(frame.down, 0)
      assert.equal(r.station.error?.limit, delta > 0 ? 'radius' : undefined)
    }
  }
}

assert.equal(sightLine(null), null)
assert.equal(sightLine(prepared()), null)
assert.equal(sightLine(approach({ sight: false })), null)
const berth = carrier()
berth.helm = true
assert.equal(sightLine(berth), null)
assert.equal(sightLine(consignment({ carrier: berth, key: 'optics' })), null)
const local = approach({ key: 'ridge', grade: 1 })
const { site } = local.job
local.ship.t = site.t
local.ship.s = site.s - stationLimits.local
assert.ok(project(local).down < -1)
local.ship.s -= 0.01
assert.equal(sightLine(local), null)
local.ship.s = site.s - 23
advance(local, 1 / 60)
const again = restore(record(local))
assert.deepEqual(sightLine(again), sightLine(local))
again.helm = false
assert.equal(sightLine(again), null)
again.helm = true
again.pause(true)
assert.equal(sightLine(again), null)
again.pause(false)
assert.ok(again.selectPort('falkenau'))
assert.equal(sightLine(again), null)
again.toggleTarget()
assert.ok(sightLine(again))

// Fly out across the boundary and come back on the same order. No
// direct position changes or resets between exit and re-acquisition.
const pass = approach({ key: 'valley', heading: 270, ds: -940, dt: 5, velocity: 8 })
assert.ok(sightLine(pass))
advance(pass, 3)
assert.equal(sightLine(pass), null)
assert.equal(pass.order('plot'), '')
for (let s = 0; s < 180 && !sightLine(pass); s++) advance(pass, 1)
assert.ok(sightLine(pass))

// Verify that sampling the lens each tick cannot steer or damp a gust.
const a = approach({ key: 'alpine', phase: 4 })
const b = approach({ key: 'alpine', phase: 4, sight: false })
let drift = 0
for (let n = 0; n < 960; n++) {
  const keys = n > 590 && n < 646 ? { steer: -1 } : {}
  for (const r of [a, b]) advance(r, 1 / 60, keys)
  const line = project(a)
  drift = Math.max(drift, Math.abs(line.right * line.radius))
}
assert.ok(drift > 5)
assert.deepEqual(a.ship, b.ship)
assert.deepEqual(a.station, b.station)

for (const fail of [false, true]) {
  const r = approach({ phase: 0 })
  const opening = r.balance
  for (const i of [2, 1, 0]) {
    advance(r, i === 2 ? 20 : 28.78)
    if (i === 0 && fail) r.ship.altitude = r.ship.setAltitude = r.job.site.high - 0.1
    assert.ok(sightLine(r))
    const item = sendCase(r, i)
    assert.equal(item.location, fail && !i ? 'lost' : 'delivered')
    assert.equal(sightLine(r), null)
    r.helm = true
    const copy = restore(record(r))
    assert.equal(!!sightLine(copy), i > 0)
    if (i) {
      assert.equal(copy.balance, opening)
      copy.toggleTarget()
      assert.equal(sightLine(copy), null)
      copy.toggleTarget()
      assert.ok(sightLine(copy))
    }
  }
  const paid = fail ? 480 : 660
  assert.equal(r.balance, opening + paid)
  assert.equal(settle(flyToMast(r), r.job.id).receipt.fee, paid)
  assert.equal(sightLine(r), null)
  assert.ok(restore(record(r, 'port')).upgrades.sight)
}
console.log('S04 sight · bridge, six headings, three fields, drift, return and final payments verified.')
