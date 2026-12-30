import assert from 'node:assert/strict'
import { tick } from '../src/passage/route.js'
import { settle } from '../src/passage/settlement.js'
import { weigh } from '../src/passage/trim.js'
import { cannotSave } from '../src/passage/snapshot.js'
import { advance } from './dispatch-fixture.mjs'
import { atField, staged, restore, record } from './drop-fixture.mjs'
import {
  age,
  earned,
  interlock,
  latestDrop,
  requestRelease,
  riskTicks,
  riskSeconds,
  secure,
  suspend,
  underway,
  without,
} from '../src/passage/drop/release.js'

function set(options, index = 0) {
  const r = atField(options)
  const item = staged(r, index)
  assert.ok(cannotSave(r))
  assert.match(requestRelease(r), /Settling/)
  advance(r, 3.2)
  assert.ok(r.station.parked)
  return [r, item]
}
function launch(r, item) {
  const payload = r.trim.payload
  const projected = without(r, item)
  assert.equal(requestRelease(r), '')
  assert.ok(requestRelease(r))
  assert.equal(r.trim.payload, payload)
  advance(r, tick)
  assert.equal(item.location, 'falling')
  assert.equal(item.bay, null)
  assert.equal(underway(r), item)
  assert.equal(age(r, item), 0)
  assert.equal(r.trim.payload, payload - item.mass)
  assert.ok(Math.abs(r.trim.longitudinal - projected.longitudinal) < 0.01)
  assert.ok(Math.abs(r.trim.lateral - projected.lateral) < 0.01)
  assert.ok(Math.abs(r.trim.margin - projected.margin) < 0.01)
  assert.ok(!secure(item))
  assert.ok(requestRelease(r))
}

const loading = atField()
const home = structuredClone(loading.freight)
const before = loading.trim
const f = loading.freight[0]
for (const x of [115, 120, 125, 133]) {
  const p = { x, y: 2.76 }
  assert.ok(suspend(loading, f, p))
  assert.ok(!suspend(loading, loading.freight[1], p))
  assert.deepEqual(loading.trim, weigh([{ ...home[0], ...p }, ...home.slice(1)], loading.fuel))
  assert.equal(loading.trim.mass, before.mass)
  assert.equal(without(loading, f).margin, before.margin + f.mass)
}
assert.ok(secure(f))
assert.deepEqual(loading.freight, home)
assert.deepEqual(loading.trim, before)

const [cancel, held] = set()
for (const patch of [
  { stage: 'raised' },
  { door: 0.95 },
  { item: cancel.freight[2] },
  { pose: { ...cancel.airCrane.pose, turn: 1 } },
]) {
  const original = cancel.airCrane
  cancel.airCrane = { ...original, ...patch }
  assert.ok(interlock(cancel))
  cancel.airCrane = original
}
assert.equal(requestRelease(cancel), '')
// The motion step occurs after the key edge but before the catch trips.
cancel.ship.altitude = cancel.job.site.high - 0.001
cancel.ship.climb = 1.5
advance(cancel, tick)
assert.equal(held.location, 'hook')
assert.equal(cancel.airCrane.pending, false)
assert.match(cancel.airCrane.reason, /Too high/)
advance(cancel, 28)
assert.ok(cancel.station.parked)
assert.equal(held.location, 'hook')
assert.equal(earned(cancel), 0)
launch(cancel, held)
assert.equal(settle(cancel, cancel.job.id).receipt, undefined)
advance(cancel, tick * (riskTicks - 1))
assert.equal(held.location, 'falling')
assert.equal(earned(cancel), 0)
advance(cancel, tick)
assert.equal(held.location, 'delivered')
assert.equal(earned(cancel), 180)
assert.ok(!underway(cancel))
assert.equal(latestDrop(cancel), held)
assert.equal(held.drop.end - held.drop.start, riskTicks)
assert.ok(!suspend(cancel, held, cancel.airCrane.pose))
cancel.ship.altitude = cancel.job.site.high + 2
advance(cancel, 1)
assert.equal(earned(cancel), 180)
delete cancel.airCrane
assert.equal(earned(restore(record(cancel))), 180)

// With ASL hold on, the initial buoyancy pulse alone is enough for the
// heavier case to exceed the ceiling and return before the final tick.
const heights = []
for (const i of [0, 2]) {
  const [r, item] = set({ level: 1597.55 }, i)
  launch(r, item)
  const low = r.ship.altitude
  let peak = low
  for (let n = 0; n < riskTicks; n++) {
    advance(r, tick)
    peak = Math.max(peak, r.ship.altitude)
  }
  heights.push(peak)
  assert.ok(peak > low && r.ship.holdAltitude)
  if (i === 0) {
    assert.equal(item.location, 'lost')
    assert.equal(item.drop.failure.limit, 'high')
    const first = structuredClone(item.drop.failure)
    advance(r, 15)
    assert.ok(r.ship.altitude < 1600)
    assert.deepEqual(item.drop.failure, first)
  } else assert.equal(item.location, 'delivered')
}
assert.ok(heights[0] > heights[1])
const sides = []
for (const pads of [
  ['P03', 'S05', 'P06'],
  ['S03', 'P05', 'S06'],
]) {
  const [r, item] = set({ pads }, 2)
  const tilt = r.ship.roll
  launch(r, item)
  advance(r, 1.1)
  assert.ok(Math.abs(r.ship.pitch) > 0.2)
  advance(r, riskSeconds - 1.1)
  sides.push(r.ship.roll)
  assert.ok(Math.abs(r.ship.roll - tilt) > 0.12)
  assert.ok(Math.sign(r.ship.slip) === Math.sign(r.ship.roll))
}
assert.ok(sides[0] * sides[1] < 0)

// A repeatable gust may disrupt speed after commitment. Only a spatial
// excursion latches a loss. Check the first and last exposed ticks.
for (const last of [1, riskTicks, riskTicks + 1]) {
  const [r, item] = set()
  launch(r, item)
  if (last > 1) advance(r, (last - 1) * tick)
  r.ship.altitude = r.job.site.low - 1
  advance(r, tick)
  r.ship.altitude = r.ship.setAltitude
  advance(r, riskSeconds)
  assert.equal(item.location, last > riskTicks ? 'delivered' : 'lost')
  if (last <= riskTicks) assert.equal(item.drop.failure.step, item.drop.start + last)
}
for (const ds of [-30, 0]) {
  let replica
  for (const fps of [30, 60, 144]) {
    const [r, item] = set({ key: 'ridge', ds })
    launch(r, item)
    for (let i = 0; i < 6 * fps; i++) advance(r, 1 / fps)
    assert.equal(item.location, ds ? 'lost' : 'delivered')
    assert.ok(!r.station.slow)
    if (ds) {
      assert.equal(item.drop.failure.limit, 'radius')
      assert.ok(item.drop.failure.margin > 0)
    }
    const result = {
      id: item.id,
      position: r.ship.s,
      drop: item.drop,
      fee: earned(r),
      payload: r.trim.payload,
    }
    if (replica) assert.deepEqual(result, replica)
    replica = result
  }
}
console.log(
  'Verified hook moments, new catch edge, 312 exposed ticks, drift, list, weight and one-way outcomes.',
)
