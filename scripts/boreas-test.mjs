import assert from 'node:assert/strict'
import { advance, terrain, plan } from './dispatch-fixture.mjs'
import { equipped, rig } from './boreas-fixture.mjs'
import { record, restore, tamper, consignment } from './drop-fixture.mjs'
import { sendCase, flyToMast } from './tally-fixture.mjs'
import { fit } from '../src/passage/trim-assist.js'
import { FreightRun } from '../src/passage/freight.js'
import { settle } from '../src/passage/settlement.js'
import { fitBoreas, lockOf, indication, fitted, instruments } from '../src/passage/drop/boreas.js'
import { angle, tick } from '../src/passage/route.js'
import { riskTicks } from '../src/passage/drop/release.js'
import { rangeTo } from '../src/passage/drop/station.js'

const empty = new FreightRun({ from: 'seeburg' }, terrain)
assert.match(fitBoreas(empty, 1), /Earn another 300/)
assert.match(fitBoreas(empty, 2), /first/)
assert.match(fitBoreas(empty, '1'), /Unknown/)
assert.equal(empty.balance, 0)
assert.equal(indication(empty).state, 'Not fitted')
assert.match(fitBoreas(consignment({ docked: true }), 1), /Earn another 300/)
assert.match(fitBoreas(rig(0), 1), /mast/)
const yard = equipped(0)
assert.ok(yard.receipts[0].balance >= instruments[0].price)
assert.ok(yard.balance - yard.receipts[0].balance >= instruments[1].price)
assert.equal(fitBoreas(yard, 1), '')
assert.equal(fit(yard), '')
assert.match(fitBoreas(yard, 1), /Already/)
assert.equal(fitBoreas(yard, 2), '')
assert.equal(yard.balance, 0)
const paid = restore(record(yard))
assert.match(fitBoreas(paid, 2), /Already/)
assert.deepEqual(paid.upgrades, yard.upgrades)
assert.equal(fitted(paid), instruments[1])
tamper(yard, (s) => s.upgrades.boreas.reverse())
tamper(yard, (s) => s.upgrades.boreas.push(s.upgrades.boreas[1]))
tamper(yard, (s) => (s.upgrades.boreas[1].price = 800))
tamper(yard, (s) => (s.upgrades.boreas[0].after = s.receipts[0].id))
tamper(yard, (s) => delete s.upgrades.boreas)
tamper(yard, (s) => (s.upgrades.boreas[0].cheat = true))

function parked(mk = 2, options = {}) {
  const r = rig(mk, { phase: 19, ...options })
  assert.match(r.order('boreas'), mk ? /Park/ : /Fit/)
  advance(r, 4)
  assert.ok(r.station.parked)
  if (mk) {
    assert.equal(indication(r).state, 'Standby')
    assert.equal(r.order('boreas'), '')
    assert.equal(indication(r).state, 'Holding')
    assert.equal(rangeTo(lockOf(r), r.station.hatch), 0)
    assert.equal(lockOf(r).altitude, r.ship.altitude)
  }
  return r
}
const base = parked()
advance(base, 14)
assert.equal(indication(base).state, 'At limit')
assert.ok(indication(base).direction !== null)
const active = record(base)
for (const field of ['motor', 'helm', 'lift', 's', 't', 'altitude'])
  tamper(base, (s) => (s.delivery.lock[field] = 1e6))
tamper(base, (s) => (s.delivery.direct = true))
tamper(base, (s) => (s.ship.setHeading += 0.1))
tamper(base, (s) => (s.delivery.lock.limited = 3))
tamper(base, (s) => (s.delivery.lock.secret = true))
const snapshot = restore(active)
assert.deepEqual(indication(base), indication(snapshot))
base.pause(true)
advance(base, 10)
assert.deepEqual(indication(base), indication(snapshot))
base.pause(false)
for (const seconds of [0.5, 6.5, 31]) {
  for (const r of [base, snapshot]) advance(r, seconds)
  assert.deepEqual(indication(base), indication(snapshot))
  assert.deepEqual(base.ship, snapshot.ship)
  assert.deepEqual(base.delivery, snapshot.delivery)
}
for (const field of ['steer', 'throttle', 'lift']) {
  const r = restore(active)
  const before = r.ship.airspeed
  advance(r, tick, { [field]: -1 })
  assert.ok(!lockOf(r))
  assert.equal(indication(r).effort, 0)
  assert.ok(Math.abs(r.ship.airspeed - before) < 0.1)
  if (field === 'steer') assert.equal(r.ship.holdHeading, false)
  if (field === 'lift') assert.equal(r.ship.holdAltitude, false)
  if (field === 'throttle') assert.ok(r.ship.order < r.job.site.wind)
}
for (const action of ['boreas', 'heading', 'altitude', 'pattern', 'slow', 'cruise', 'stop', 'plot']) {
  const r = restore(active)
  r.order(action)
  assert.ok(!lockOf(r), action)
  if (action === 'boreas') {
    assert.equal(r.ship.order, r.job.site.wind)
    assert.equal(r.ship.setHeading, r.job.site.from)
  }
}
const failed = restore(active)
failed.ship.gyro = false
advance(failed, tick)
assert.equal(lockOf(failed), undefined)
assert.match(failed.order('boreas'), /gyropilot/)
const edge = parked(2, { level: 1579.8 })
assert.equal(sendCase(edge, 0).drop.failure.limit, 'high')
assert.equal(lockOf(edge), undefined)

// Identical gust and release. A bounded actuator may saturate before
// its needles reach the stops. Each case must remain at risk for 312 ticks.
const compare = []
for (let mk = 0; mk <= 2; mk++) {
  const r = parked(mk)
  const fuel = r.fuel
  advance(r, 3)
  const item = sendCase(r, 0)
  assert.equal(item.location, 'delivered')
  assert.equal(item.drop.end - item.drop.start, riskTicks)
  const rise = r.ship.altitude - 1560
  let inside = 0,
    max = 0,
    limit = 0
  for (let i = 0; i < 90 * 60; i++) {
    advance(r, tick)
    const p = indication(r)
    if (!r.station.error) inside++
    if (p.state === 'At limit') limit++
    max = Math.max(max, r.station.range)
    if (p.target) {
      assert.ok(Math.abs(r.ship.order - r.job.site.wind) <= p.grade.motor + 1e-8)
      assert.ok(Math.abs(angle(r.ship.setHeading - r.job.site.from)) <= p.grade.helm + 1e-8)
      assert.ok(p.effort >= 0 && p.effort <= 1)
      assert.ok(r.ship.holdAltitude)
    }
  }
  assert.ok(fuel > r.fuel)
  assert.equal(!!lockOf(r), mk === 2)
  assert.equal(!!limit, !!mk)
  compare.push({ max, inside, rise })
}
for (const k of [1, 2]) {
  assert.ok(compare[k].max < compare[k - 1].max)
  assert.ok(compare[k].inside > compare[k - 1].inside)
  assert.ok(compare[k].rise < compare[k - 1].rise)
}

const back = parked()
sendCase(back, 0)
back.toggleTarget()
assert.equal(lockOf(back), undefined)
settle(flyToMast(back), back.job.id)
const next = restore(record(back))
assert.equal(next.book('optics', plan), '')
assert.equal(fitted(next), instruments[1])
assert.equal(indication(next).state, 'Standby')
assert.equal(next.delivery, null)
console.log('Boreas · invoices, gust saturation, manual takeover, bounded control, resume and return OK')
