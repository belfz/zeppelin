import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { Handling } from '../src/passage/handling.js'
import { holdPlan, assignCargo, marks, preview } from '../src/passage/stowage.js'
import { weigh } from '../src/passage/trim.js'
import { arrivals } from '../src/boarding.js'
const nav = JSON.parse(readFileSync('public/deck.json'))
const plan = holdPlan(nav)
const access = { ...nav.access, lashed: true, stop: 5, moored: true }
const [x, y] = arrivals['Freight hatch']
function prepare(asset = 'P01-A') {
  const item = assignCargo(plan, 'C', 'valdora', asset, asset === 'P01-A' ? 420 : 1400)
  const run = { phase: 'berth', port: 'seeburg', freight: [item], job: { manifest: ['C'] } }
  return new Handling(plan, access, run, { x, y })
}
function checkTravel(h) {
  const { x: x0, y: y0, z, turn, hook, trolley } = h.pose
  assert.ok(hook <= -11.19 && hook >= access.ground + 2.39)
  assert.ok(trolley >= access.loading[1] - 0.001 && trolley <= access.secured[1] + 0.001)
  const angle = (turn * Math.PI) / 2
  const dx = (Math.abs(Math.cos(angle)) * h.item.width + Math.abs(Math.sin(angle)) * h.item.depth) / 2
  const dy = (Math.abs(Math.sin(angle)) * h.item.width + Math.abs(Math.cos(angle)) * h.item.depth) / 2
  const hit = ([a, b, c, d]) => x0 + dx > a && x0 - dx < b && y0 + dy > c && y0 - dy < d
  assert.ok(!hit([x - 0.3, x + 0.3, y - 0.3, y + 0.3]), 'Operator clearance')
  if (z < -16) {
    assert.ok(x0 - dx > 125 && x0 + dx < 127 && y0 - dy > 3.65 && y0 + dy < 5.45)
  }
  if (z < -14.8 && hit([124.9, 127.1, 3.55, 5.55])) {
    assert.ok(x0 - dx > 125 && x0 + dx < 127 && y0 - dy > 3.65 && y0 + dy < 5.45, 'Guard clearance')
  }
  for (const other of plan.fixed) assert.ok(!hit(other.bounds), 'Keep clear of ' + other.id)
  assert.ok(!hit(nav.scout.well))
}
for (const bay of marks) {
  const h = prepare()
  const orientation = preview(plan, h.run.freight, 'C', bay, 0).error ? 1 : 0
  const raw = JSON.stringify(h.run)
  h.aim(bay, 1 - orientation)
  assert.equal(h.operate(), '')
  while (h.moving) {
    h.advance(1 / 60)
    checkTravel(h)
  }
  assert.equal(h.stage, 'raised')
  assert.match(h.operate(), /Rotate/)
  h.aim(bay, orientation)
  const projected = h.goal.trim
  assert.ok(projected.safe)
  assert.equal(h.operate(), '')
  while (h.moving) {
    assert.equal(JSON.stringify(h.run), raw)
    h.advance(1 / 60)
    checkTravel(h)
  }
  assert.equal(h.stage, 'done')
  assert.equal(h.run.freight[0].bay, bay)
  assert.deepEqual(weigh(h.run.freight), projected)
  const after = JSON.stringify(h.run)
  h.choose('C')
  h.operate()
  h.advance(1)
  assert.match(h.operate(), /another/)
  h.aim(bay === 'P05' ? 'S03' : 'P05', 1)
  assert.equal(h.operate(), '')
  h.advance(2)
  assert.equal(h.cancel(), true)
  while (h.moving) {
    h.advance(0.05)
    checkTravel(h)
  }
  assert.equal(h.stage, 'cancelled')
  assert.equal(JSON.stringify(h.run), after)
}
for (const timing of [0.01, 3, 7.3, 12, 16, 20]) {
  const h = prepare('P03-A')
  const original = JSON.stringify(h.run)
  h.operate()
  h.advance(timing)
  if (timing > h.time) {
    h.operate()
    h.advance(timing - h.time)
  }
  const start = h.time,
    originalPose = h.pose
  assert.ok(h.cancel())
  assert.equal(h.time, start)
  assert.deepEqual(h.pose, originalPose)
  while (h.moving) {
    h.advance(1 / 40)
    checkTravel(h)
  }
  assert.equal(h.time, 0)
  assert.equal(JSON.stringify(h.run), original)
}
// A late obstruction reverses the mechanism without publishing the new bay.
const h = prepare()
h.operate()
h.advance(10)
h.operate()
h.player = { x: 120.5, y: -3.46 }
h.advance(25)
assert.equal(h.stage, 'returning')
assert.match(h.reason, /Step clear/)
assert.equal(h.run.freight[0].location, 'warehouse')
console.log(
  'Verified hook, well, roller and player clearance at every tick, both orientations, cancellation and landing recheck.',
)
