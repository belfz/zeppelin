import assert from 'node:assert/strict'
import { nav, plan, advance } from './dispatch-fixture.mjs'
import { atField, consignment, record } from './drop-fixture.mjs'
import { AirCrane, fieldWork } from '../src/passage/drop/crane.js'
import { requestRelease, earned, dropFloor, riskSeconds } from '../src/passage/drop/release.js'
import { tick } from '../src/passage/route.js'

const access = { ...nav.access, lashed: true, moored: false, stop: 5 }
const player = { x: 123.9, y: 2.63 }
function arrive(options) {
  const r = atField(options)
  assert.ok(!fieldWork(r))
  r.helm = false
  const h = new AirCrane(plan, access, r, player)
  assert.throws(() => new AirCrane(plan, access, r, player))
  assert.equal(h.stage, 'idle')
  return h
}
function move(h, bay) {
  const { x, y } = plan.stations[bay] || h.quay
  for (let i = 0; i < 120; i++) {
    const dx = x - h.pose.x,
      dy = y - h.pose.y
    h.dx = Math.abs(dx) < 0.43 ? 0 : Math.sign(dx)
    h.dy = Math.abs(dy) < 0.43 ? 0 : Math.sign(dy)
    advance(h.run, 0.05)
    if (!h.dx && !h.dy) break
  }
  h.dx = h.dy = 0
  advance(h.run, 0.4)
  assert.equal(h.atHatch ? 'S04' : h.bay, bay)
}
function carry(h) {
  assert.equal(h.operate(), '')
  assert.ok(h.operate())
  advance(h.run, 2.1)
  assert.equal(h.stage, 'raised')
  assert.equal(h.item.location, 'hook')
  move(h, 'S04')
}
function stage(h) {
  carry(h)
  assert.ok(requestRelease(h.run))
  assert.equal(h.operate(), '')
  advance(h.run, 1)
  assert.equal(h.door, 1)
  assert.ok(h.pose.z < h.high)
  assert.ok(h.operate())
  advance(h.run, 4.7)
  assert.equal(h.stage, 'staged')
  assert.equal(h.door, 1)
  assert.equal(h.pose.z, dropFloor)
  assert.ok(!h.detach())
  assert.throws(() => record(h.run))
}
function commit(h) {
  const { run: r, item } = h
  for (let i = 0; i < 280 && !r.station.parked; i++) advance(r, 0.1)
  assert.equal(h.operate(), '')
  assert.ok(h.operate())
  advance(r, tick)
  assert.equal(item.location, 'falling')
  assert.equal(h.item, null)
  assert.equal(h.pose.sling, 0)
  assert.ok(!h.detach())
  assert.ok(!h.cancel())
  advance(r, riskSeconds + 0.05)
  assert.equal(h.stage, 'idle')
  assert.equal(h.door, r.freight.some((f) => f.bay) ? 1 : 0)
  assert.ok(!item.bay)
}
assert.ok(!fieldWork(consignment({ docked: true })))
assert.ok(!fieldWork(consignment()))
const empty = arrive()
advance(empty.run, tick)
assert.ok(empty.door > 0 && empty.door < 1)
const opening = empty.door
empty.run.pause(true)
advance(empty.run, 2)
assert.equal(empty.door, opening)
empty.run.pause(false)
advance(empty.run, 1.25)
assert.equal(empty.door, 1)
assert.ok(!empty.attached)
assert.ok(empty.detach())
assert.equal(empty.door, 0)
const wrong = arrive()
for (const change of [{ id: 'foreign' }, { rig: null }, { mass: 4 }, { asset: 'test' }]) {
  const item = wrong.run.freight[0]
  wrong.run.freight[0] = { ...item, ...change }
  assert.ok(wrong.operate())
  wrong.run.freight[0] = item
}
for (const delay of [-1.6, -0.62, 0, 0.4, 1.3, 2.8, 4.1, 5.75]) {
  const h = arrive()
  const items = structuredClone(h.run.freight)
  if (delay < 0) {
    h.operate()
    advance(h.run, 1.65 + delay)
  } else {
    carry(h)
    h.operate()
    advance(h.run, delay)
  }
  assert.ok(h.cancel())
  advance(h.run, 13)
  assert.equal(h.door, 0)
  assert.deepEqual(h.run.freight, items)
  assert.ok(h.detach())
  assert.ok(!h.run.airCrane)
}
const drift = arrive({ key: 'ridge' })
stage(drift)
drift.run.ship.t += 60
assert.match(drift.operate(), /Outside circle/)
assert.equal(drift.item.location, 'hook')
advance(drift.run, 15)
assert.ok(!drift.item.drop)
drift.rotate()
advance(drift.run, 5.5)
assert.equal(drift.door, 1)
assert.equal(drift.stage, 'raised')
move(drift, 'S05')
assert.match(drift.operate(), /occupied/)
move(drift, 'S06')
assert.match(drift.operate(), /Rotate/)
drift.rotate()
advance(drift.run, 0.5)
assert.equal(drift.operate(), '')
advance(drift.run, 2)
assert.equal(drift.run.freight[0].bay, 'S06')
assert.equal(drift.run.freight[0].rotation, 1)
assert.equal(drift.door, 1)
assert.ok(drift.detach())
assert.equal(drift.door, 0)
const h = arrive()
stage(h)
advance(h.run, 23)
assert.equal(h.item.location, 'hook')
commit(h)
move(h, 'S05')
stage(h)
commit(h)
assert.equal(earned(h.run), 400)
assert.equal(h.run.trim.payload, 400)
assert.ok(h.detach())
const again = new AirCrane(plan, access, h.run, player)
assert.equal(again.bay, 'P06')
stage(again)
commit(again)
assert.equal(earned(h.run), 660)
assert.equal(h.run.trim.payload, 0)
assert.ok(again.detach())
assert.ok(!fieldWork(h.run))
console.log(
  'Worked the airborne crane through misalignment, drift, restow, eight interruptions, three releases and a return to station.',
)
