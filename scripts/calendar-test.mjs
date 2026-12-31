import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { calendarTime, missionTime, VoyageClock } from '../src/voyage-clock.js'
import { inboundRaid } from '../src/defence/patrol.js'
import { acknowledgeCrash } from '../src/passage/breakage.js'
import { payDrops, paymentTime } from '../src/passage/drop/tally.js'
import { fitEquipment } from '../src/passage/fitting.js'
import { operations, service } from '../src/passage/gyropilot.js'
import { recover } from '../src/passage/settlement.js'
import { decode, encode } from '../src/passage/snapshot.js'
import { commitPlacement } from '../src/passage/stowage.js'
import { advance, checks, nav, plan, terrain } from './dispatch-fixture.mjs'
import { record, restore, tamper } from './drop-fixture.mjs'
import { regain } from './tally-fixture.mjs'

const bookmark = (name) => restore(readFileSync('docs/' + name + '.json', 'utf8'))
const earliest = Date.UTC(1700, 0)
const latest = Date.UTC(2200, 11, 31, 23, 59)
const leap = Date.UTC(2024, 1, 29, 23, 59)

// Replace only the calendar fields. Compare the entire simulation packet,
// including ship motion, timers, appointments, orders and immutable accounts.
function edit(r, when) {
  const before = JSON.parse(record(r)).state
  const original = missionTime(before.clock)
  r.clock.setCalendar(when)
  const raw = record(r)
  const after = JSON.parse(raw).state
  assert.equal(after.clock.utcMs, when)
  assert.equal(missionTime(after.clock), original)
  assert.equal(calendarTime(r.clock, original), when)
  // A new date discards the previous day's short-lived visual origin.
  assert.equal(after.clock.midnightAt, undefined)
  delete before.clock.midnightAt
  before.clock.utcMs = when
  before.clock.calendarOffsetMs = when - original
  assert.deepEqual(after, before)
  const saved = restore(raw)
  assert.equal(saved.clock.utcMs, when)
  assert.equal(missionTime(saved.clock), original)
  return saved
}

const clock = new VoyageClock({ rate: 20 })
const origin = clock.utcMs
assert.ok(!('calendarOffsetMs' in clock.toJSON()))
clock.tick(100)
clock.setCalendar(leap)
clock.tick(900)
assert.equal(clock.utcMs, leap) // no wall time from the open editor
clock.tick(2400)
assert.equal(clock.utcMs, leap + 30000)
assert.equal(missionTime(clock), origin + 30000)
clock.setCalendar(earliest)
for (const value of [earliest - 1, latest + 60000, NaN, 0.1, null])
  assert.throws(() => clock.setCalendar(value), RangeError)
assert.equal(clock.utcMs, earliest)
clock.setTime(origin)
assert.ok(!('calendarOffsetMs' in clock.toJSON()))

// A legacy voyage immediately before a deterministic gyropilot failure.
const lounge = bookmark('passage/bookmarks/05-lounge')
assert.equal(lounge.rate, 20)
assert.ok(!('calendarOffsetMs' in lounge.clock.toJSON()))
const fuse = edit(lounge, latest)
advance(fuse, 3.1)
assert.equal(new Date(restore(record(fuse)).clock.utcMs).getUTCFullYear(), 2201)
assert.equal(fuse.gyropilot.state, 'healthy')
const repair = edit(fuse, earliest)
advance(repair, 15.2)
assert.equal(repair.gyropilot.state, 'healthy')
advance(repair, 0.2)
assert.equal(repair.gyropilot.state, 'blown')
for (const [step, { duration }] of Object.entries(operations)) {
  assert.equal(service(repair, step), '')
  advance(repair, duration + 0.02)
}
assert.equal(repair.gyropilot.state, 'powered')
assert.ok(repair.gyropilot.restoredAt >= repair.gyropilot.failedAt)
edit(repair, leap)

const cargo = edit(bookmark('passage/repair/helm'), latest)
advance(cargo, 4.9)
assert.equal(cargo.breakage.stage, 'armed')
const spill = edit(cargo, earliest)
advance(spill, 0.2)
assert.equal(spill.breakage.stage, 'alert')
assert.ok(acknowledgeCrash(spill))
edit(spill, leap)

const patrol = bookmark('scout/freight/03-patrol')
const remaining = patrol.pirateDue - missionTime(patrol.clock)
const moved = edit(patrol, latest)
assert.equal(moved.pirateDue - missionTime(moved.clock), remaining)
assert.equal(inboundRaid(moved), false)
advance(moved, remaining / 1000 / moved.rate - 0.1)
assert.equal(inboundRaid(moved), false)
const arrival = edit(moved, earliest)
advance(arrival, 0.2)
assert.equal(inboundRaid(arrival), true)

// Drop the last case at the saved field, then move behind the payment.
const field = edit(bookmark('parachute/bookmarks/08-recover'), latest)
regain(field)
assert.equal(field.balance, 440)
assert.ok(Math.abs(paymentTime(field) - field.delivery.paidAt) <= 1)
const paid = edit(field, earliest)
assert.equal(payDrops(paid), false)
tamper(paid, (s) => (s.delivery.paidAt += 2000))
assert.ok(recover(paid))
assert.equal(paid.receipts.at(-1).utc, missionTime(paid.clock))
edit(paid, leap)

const yard = edit(bookmark('scout/freight/01-workshop'), earliest)
assert.equal(fitEquipment(yard, 'lark'), '')
assert.equal(yard.upgrades.lark.utc, missionTime(yard.clock))
const next = edit(yard, leap)
assert.equal(next.balance, 124)
next.pause(true)
next.clock.setCalendar(leap + 59000)
advance(next, 1)
assert.equal(next.clock.utcMs, leap + 59000)
next.pause(false)
advance(next, 1)
assert.equal(next.clock.utcMs, Date.UTC(2024, 2, 1))
const savedAt = Date.UTC(2026, 11, 31, 19, 20)
const raw = encode(next, JSON.parse(record(next)).cabin, 'voyage', savedAt)
assert.equal(decode(raw, { plan, nav, terrain }).savedAt, savedAt)
for (const offset of [null, '1', 0.5, Number.MAX_SAFE_INTEGER, -Number.MAX_SAFE_INTEGER])
  tamper(next, (s) => (s.clock.calendarOffsetMs = offset))
tamper(next, (s) => (s.clock.midnightAt = s.steps + 1))
tamper(next, (s) => s.balance++)
tamper(next, (s) => (s.upgrades.lark.utc = missionTime(s.clock) + 1))
assert.equal(next.book('optics', plan), '')
assert.equal(next.job.booked, missionTime(next.clock))
assert.equal(commitPlacement(plan, next, next.job.manifest[0], 'P03', 0), '')
next.helm = next.sealed = true
assert.equal(next.leave(checks), '')
assert.equal(next.job.departed, missionTime(next.clock))
advance(next, 11)
edit(next, latest)

console.log('Calendar edits preserve mission time, faults, orders, payments, upgrades and save stamps.')
