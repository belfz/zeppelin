import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { Handling } from '../src/passage/handling.js'
import { marks } from '../src/passage/stowage.js'
import { FreightRun } from '../src/passage/freight.js'
import { stowageProblem } from '../src/passage/logistics.js'
import { arrivals } from '../src/boarding.js'
import { elevation, plan } from './dispatch-fixture.mjs'

const nav = JSON.parse(readFileSync('public/deck.json'))
const [x, y] = arrivals['Freight hatch']
function prepare(job = 'optics') {
  const run = new FreightRun({}, elevation)
  assert.equal(run.book(job, plan), '')
  return new Handling(plan, { ...nav.access, lashed: true, stop: 5, moored: true }, run, { x, y })
}
function checkTravel(h) {
  const { x: x0, y: y0, z, turn, hook } = h.load
  assert.ok(hook <= -11.65 && hook >= nav.access.ground + 2.39)
  const angle = (turn * Math.PI) / 2
  const dx = (Math.abs(Math.cos(angle)) * h.item.width + Math.abs(Math.sin(angle)) * h.item.depth) / 2
  const dy = (Math.abs(Math.sin(angle)) * h.item.width + Math.abs(Math.cos(angle)) * h.item.depth) / 2
  const hit = ([a, b, c, d]) => x0 + dx > a && x0 - dx < b && y0 + dy > c && y0 - dy < d
  if (z < plan.deck + 1.9) assert.ok(!hit([x - 0.3, x + 0.3, y - 0.3, y + 0.3]), 'Operator clearance')
  if (z < plan.deck || (z < -14.8 && hit([124.9, 127.1, 3.55, 5.55])))
    assert.ok(x0 - dx > 125 && x0 + dx < 127 && y0 - dy > 3.65 && y0 + dy < 5.45, 'Guard clearance')
  for (const other of plan.fixed) {
    if (hit(other.bounds))
      assert.ok(
        z > plan.deck + nav.furniture.find((f) => f.consignment === other.id).height,
        'Clear ' + other.id,
      )
  }
  assert.ok(!hit(nav.scout.well))
}
function frame(h, dx = 0, dy = 0) {
  h.advance(1 / 60, dx, dy)
  if (h.attached) checkTravel(h)
}
function finish(h) {
  const inventory = JSON.stringify(h.run.freight)
  for (let i = 0; h.moving && i < 900; i++) {
    assert.equal(JSON.stringify(h.run.freight), inventory)
    frame(h, 1, -1)
  }
  assert.ok(!h.moving)
}
// Drive exclusively by independent key directions. Release when close
// enough, then let the motor coast to a stop before trying the lift.
function drive(h, id) {
  const target = id === 'S04' ? h.quay : plan.stations[id]
  for (const axis of ['x', 'y']) {
    const sign = Math.sign(target[axis] - h.pose[axis])
    for (let i = 0; i < 420 && (target[axis] - h.pose[axis]) * sign > 0.63; i++)
      frame(h, axis === 'x' ? sign : 0, axis === 'y' ? sign : 0)
  }
  for (let i = 0; i < 25; i++) frame(h)
  assert.equal(h.atHatch ? 'S04' : h.bay, id)
}
function lift(h) {
  assert.equal(h.operate(), '')
  finish(h)
  assert.equal(h.stage, 'raised')
}
function land(h) {
  const before = h.goal.trim
  assert.equal(h.operate(), '')
  finish(h)
  assert.equal(h.stage, 'idle')
  assert.deepEqual(h.run.trim, before)
}
function turn(h) {
  h.rotate()
  for (let i = 0; i < 25; i++) frame(h)
}

for (const bay of marks) {
  const h = prepare()
  lift(h)
  assert.match(h.operate(), /S04/)
  const atWell = h.goal.trim
  h.advance(0.4, 0, -1)
  assert.notEqual(h.goal.trim.side, atWell.side)
  h.advance(0.47, 0, -1)
  assert.match(h.operate(), /aisle/)
  assert.equal(h.goal.trim.payload, 420)
  drive(h, bay)
  if (!h.goal.error) turn(h)
  assert.match(h.operate(), /Rotate/)
  assert.equal(h.stage, 'raised')
  turn(h)
  land(h)
  assert.equal(h.run.freight[0].bay, bay)
  assert.equal(stowageProblem(h.run), '')
  lift(h)
  drive(h, bay === 'P05' ? 'S03' : 'P05')
  assert.equal(h.goal.trim.payload, 420)
  if (h.goal.error) turn(h)
  land(h)
  assert.equal(h.run.freight[0].bay, bay === 'P05' ? 'S03' : 'P05')
}

const heavy = prepare('machinery')
lift(heavy)
drive(heavy, 'P03')
land(heavy)
assert.match(stowageProblem(heavy.run), /every item/)
assert.equal(heavy.pickup.id, heavy.run.freight[0].id)
drive(heavy, 'S04')
lift(heavy)
drive(heavy, 'P03')
assert.match(heavy.operate(), /occupied/)
turn(heavy)
assert.match(heavy.operate(), /occupied/)
drive(heavy, 'P05')
land(heavy)
assert.match(stowageProblem(heavy.run), /Port heavy/)
lift(heavy)
drive(heavy, 'S05')
turn(heavy)
land(heavy)
assert.equal(stowageProblem(heavy.run), '')
assert.deepEqual(
  heavy.run.freight.map((i) => i.bay),
  ['P03', 'S05'],
)

for (const mode of ['lifting', 'carry', 'lowering', 'restow']) {
  for (const t of [0, 0.08, 0.51, 1.04, 1.37, 1.49]) {
    const h = prepare()
    if (mode === 'restow') {
      lift(h)
      drive(h, 'P03')
      land(h)
      drive(h, 'P03')
    }
    const before = JSON.stringify(h.run.freight)
    h.operate()
    if (mode !== 'lifting') {
      finish(h)
      drive(h, 'S03')
      h.rotate()
      if (mode === 'lowering') {
        h.advance(0.41)
        assert.equal(h.operate(), '')
      }
    }
    h.advance(t)
    const p = { ...h.load }
    assert.ok(h.cancel())
    assert.equal(h.cancel(), false)
    for (const axis of ['x', 'y', 'z', 'turn', 'hook']) assert.equal(h.load[axis], p[axis])
    finish(h)
    assert.equal(h.stage, 'cancelled')
    assert.equal(JSON.stringify(h.run.freight), before)
  }
}
const h = prepare()
lift(h)
drive(h, 'P03')
h.operate()
h.player = { x: 120.5, y: -3.46 }
h.advance(25)
assert.equal(h.stage, 'returning')
assert.match(h.reason, /Step clear/)
finish(h)
assert.equal(h.run.freight[0].location, 'warehouse')
for (const fps of [20, 30, 60, 120]) {
  const h = prepare()
  for (let i = 0; i < fps; i++) {
    h.advance(1 / fps, -1, -1)
    if (i === 1)
      assert.ok(h.pose.swayX > 0 && h.pose.swayY > 0, 'An accelerating trolley leads the hook')
    assert.ok(Math.max(Math.abs(h.pose.swayX), Math.abs(h.pose.swayY)) <= 0.18)
  }
  assert.ok(Math.abs(Math.hypot(h.pose.x - h.quay.x, h.pose.y - h.quay.y) - 3.365) < 0.001)
  h.advance(0.44)
  assert.ok(h.pose.swayX < 0 && h.pose.swayY < 0, 'Load swings past the trolley on braking')
  h.advance(3)
  assert.ok(Math.abs(h.pose.swayX) < 0.001, 'Idle hook settles')
  liftAtEdge(h)
}
function liftAtEdge(h) {
  assert.match(h.operate(), /S04/)
  drive(h, 'S04')
  lift(h)
  for (const [dx, dy] of [
    [-1, 1],
    [1, 1],
    [1, -1],
    [-1, -1],
  ]) {
    h.rotate()
    for (let i = 0; i < 330; i++) frame(h, dx, dy)
  }
}
console.log(
  'Verified manual crane travel, clearance, continuous moments, missed drops, all eight stops, restow, reversals and late obstruction.',
)
