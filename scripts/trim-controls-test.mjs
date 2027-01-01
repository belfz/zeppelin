import assert from 'node:assert/strict'
import { advance, nav, plan } from './dispatch-fixture.mjs'
import { record, restore, staged } from './drop-fixture.mjs'
import { assisted, boreasParts, buy, fieldRun, gaugeParts, yard } from './trim-fixture.mjs'
import { itemById } from '../src/passage/catalogue.js'
import { quote, sellEquipment, specification } from '../src/passage/fitting.js'
import { service } from '../src/passage/gyropilot.js'
import { tick } from '../src/passage/route.js'
import { weigh } from '../src/passage/trim.js'
import { AirCrane } from '../src/passage/drop/crane.js'
import { trimOutput, trimStops } from '../src/passage/drop/automatic-trim.js'
import { loadGauge } from '../src/passage/drop/load-gauge.js'
import { forecast } from '../src/passage/drop/plot.js'
import { earned, releaseLift, requestRelease, riskTicks, settleLift } from '../src/passage/drop/release.js'
import { statement } from '../src/passage/drop/tally.js'

const near = (a, b, delta = 1e-8) => assert.ok(Math.abs(a - b) < delta, a + ' ≠ ' + b)
assert.deepEqual(assisted.map((id) => itemById(id).price), [280, 450, 300, 900, 1800])
for (const [first, second] of [[gaugeParts, boreasParts], [boreasParts, gaugeParts]]) {
  const r = yard()
  assert.match(quote(r, 'gauge').error, /Trim assist/)
  for (const id of first) buy(r, id)
  assert.match(quote(r, 'auto-trim').error, first === gaugeParts ? /Mk II/ : /Load gauge/)
  for (const id of second) buy(r, id)
  buy(r, 'auto-trim')
  const paid = restore(record(r, 'port'))
  assert.equal(paid.balance, r.balance)
  assert.ok(specification(paid.upgrades).gauge && specification(paid.upgrades).autoTrim)
  for (const id of ['gauge', 'boreas-2'])
    assert.match(sellEquipment(paid, id), /Automatic trim/)
  assert.match(sellEquipment(paid, 'trim'), /Load gauge/)
  assert.equal(sellEquipment(paid, 'auto-trim'), '')
  assert.equal(paid.balance - r.balance, 1260)
  assert.ok(specification(paid.upgrades).gauge && !specification(paid.upgrades).autoTrim)
  assert.equal(sellEquipment(paid, 'gauge'), '')
  assert.equal(sellEquipment(paid, 'boreas-2'), '')
  const sold = restore(record(paid, 'port'))
  assert.ok(!sold.upgrades.gauge && !sold.upgrades['auto-trim'])
  assert.ok(sold.upgrades.trim && sold.upgrades.boreas.length === 1)
  assert.ok(!specification(sold.upgrades).gauge)
}

// Fuel alone reverses the choice. A damaged case still contributes its
// full moment, but cannot be the recommendation until repaired.
const light = fieldRun('valley', gaugeParts, { pads: ['P03', 'S05', 'P02'] })
assert.equal(loadGauge(light).best.number, 3)
light.fuel = 450
assert.equal(loadGauge(light).best.number, 1)
light.breakage = { id: light.freight[0].id, stage: 'spilled' }
assert.notEqual(loadGauge(light).best.number, 1)
assert.equal(loadGauge(light).rows[0].lift, undefined)
light.breakage.stage = 'patched'
assert.equal(loadGauge(light).best.number, 1)
light.ballast.push({ x: 123, y: 1.2, mass: 130 })
for (const { item, after } of loadGauge(light).rows)
  assert.deepEqual(after, weigh(light.freight.filter((f) => f !== item), light.fuel, light.ballast))

// Use the real trolley for an aborted traverse. Its original bed stays
// reserved even while the moment is computed at the suspension point.
const abort = fieldRun('valley', assisted)
abort.helm = false
const access = { ...nav.access, lashed: true, moored: false, stop: 5 }
const crane = new AirCrane(plan, access, abort, { x: 123.82, y: 2.71 })
const load = structuredClone(abort.freight)
assert.equal(crane.operate(), '')
advance(abort, 2)
crane.dy = 1
advance(abort, 1.5)
const suspended = loadGauge(abort)
assert.equal(suspended.rows.length, 1)
assert.equal(suspended.hook, crane.item)
assert.equal(suspended.hook.suspension.y, crane.pose.y)
assert.deepEqual(suspended.now, weigh([{ ...load[0], ...crane.pose }, ...load.slice(1)], abort.fuel))
assert.deepEqual(suspended.rows[0].after, weigh(load.slice(1), abort.fuel))
assert.ok(Math.abs(suspended.auto.roll) > 0)
assert.throws(() => record(abort), /crane|lift|hook/i)
assert.ok(crane.cancel())
advance(abort, 6)
assert.ok(crane.detach())
assert.deepEqual(abort.freight, load)
assert.equal(earned(abort), 0)
assert.equal(abort.delivery.heave, 0)
assert.equal(trimOutput(abort).roll, 0)
assert.equal(loadGauge(abort).rows.length, 3)

// Short final with the same weather, fuel, case order and release ticks.
// The fixture only omits trolley travel. The actual catch, motion, checks
// and individual credit run for the whole interval including the last tick.
function drop(r, i, wait = 0) {
  const advice = loadGauge(r)?.rows.find((row) => row.item === r.freight[i])
  const item = staged(r, i)
  advance(r, wait)
  const outlook = forecast(r)
  const view = loadGauge(r)
  if (view) {
    assert.equal(view.hook, item)
    assert.deepEqual(view.rows[0].lift, outlook.lift)
  }
  const before = earned(r), heave = r.delivery.heave
  assert.equal(requestRelease(r), '')
  assert.ok(requestRelease(r))
  advance(r, tick)
  assert.equal(item.location, 'falling')
  near(r.delivery.heave, settleLift(heave, tick) + releaseLift(item))
  if (view) {
    // At fixed height the comparison before lifting must match the
    // measured rise just as closely as the live staged forecast.
    near(advice.lift.rise, outlook.lift.rise)
    for (const field of ['longitudinal', 'lateral', 'margin'])
      near(r.trim[field], view.rows[0].after[field], 0.0011)
    assert.equal(loadGauge(r).rows.length, 0)
  }
  const { altitude, roll } = r.ship
  let peak = altitude, low = altitude, swing = 0, slip = 0
  for (let n = 0; n < riskTicks; n++) {
    assert.equal(item.location, 'falling')
    assert.equal(earned(r), before)
    const output = trimOutput(r)
    assert.ok(output.lift >= 0 && output.lift <= trimStops.lift)
    assert.ok(Math.abs(output.roll) <= trimStops.list)
    if (n === 0 && view?.auto && !i && r.ship.gyro) assert.ok(output.liftLimited)
    advance(r, tick)
    peak = Math.max(peak, r.ship.altitude)
    low = Math.min(low, r.ship.altitude)
    swing = Math.max(swing, Math.abs(r.ship.roll - roll))
    slip = Math.max(slip, Math.abs(r.ship.slip))
  }
  delete r.airCrane
  assert.equal(item.drop.end - item.drop.start, riskTicks)
  assert.equal(item.location, 'delivered')
  near(outlook.lift.peak, peak)
  near(outlook.lift.low, low)
  near(outlook.lift.rise, peak - altitude)
  return { rise: peak - altitude, swing, slip }
}

function deliver(key, parts, order) {
  const r = fieldRun(key, parts)
  const original = record(r)
  const gauge = loadGauge(r)
  assert.equal(gauge?.best.number, parts.length ? 3 : undefined)
  assert.equal(record(r), original)
  const motion = order.map((index, i) => drop(r, index, i ? 0 : 1.5))
  assert.equal(earned(r), key === 'valley' ? 660 : 2160)
  assert.equal(r.balance, r.job.terms.opening + earned(r))
  assert.equal(restore(record(r)).balance, r.balance)
  assert.equal(loadGauge(r), null)
  return { motion, ship: r.ship, fuel: r.fuel, cases: statement(r), time: r.delivery.paidAt }
}
for (const key of ['valley', 'ridge']) {
  for (const order of [[0, 1, 2], [2, 1, 0]]) {
    const manual = deliver(key, [], order)
    const passive = deliver(key, gaugeParts, order)
    const automatic = deliver(key, assisted, order)
    assert.deepEqual(passive, manual)
    assert.deepEqual(automatic.cases, manual.cases)
    assert.equal(automatic.time, manual.time)
    assert.equal(automatic.fuel, manual.fuel)
    assert.ok(automatic.motion[0].rise < manual.motion[0].rise * 0.5)
    assert.ok(automatic.motion[0].swing < manual.motion[0].swing * 0.6)
    assert.ok(automatic.motion[0].slip < manual.motion[0].slip * 0.6)
  }

  // With the position lock engaged, Boreas works on the residual lift.
  const mk2 = fieldRun(key, [...gaugeParts, ...boreasParts], { lock: true })
  const active = fieldRun(key, assisted, { lock: true })
  const base = drop(mk2, 0, 2)
  const held = drop(active, 0, 2)
  assert.ok(held.rise < base.rise && held.swing < base.swing)
  const resumed = restore(record(active))
  assert.ok(resumed.delivery.heave > 0 && resumed.delivery.lock)
  for (const run of [active, resumed]) advance(run, 0.7)
  assert.deepEqual(active.ship, resumed.ship)
  assert.deepEqual(trimOutput(active), trimOutput(resumed))
  assert.deepEqual(loadGauge(active), loadGauge(resumed))
  assert.equal(active.fuel, resumed.fuel)
}

// A blown fuse removes both corrections. Re-energising the drive does
// not silently re-engage Boreas or issue a command to the safety catch.
const unpowered = [fieldRun('ridge', gaugeParts), fieldRun('ridge', assisted)]
for (const r of unpowered) {
  r.ship.gyro = false
  r.gyropilot.state = 'blown'
  assert.ok(loadGauge(r).best)
  drop(r, 0)
}
assert.deepEqual(unpowered[0].ship, unpowered[1].ship)
assert.equal(unpowered[0].fuel, unpowered[1].fuel)
const outage = fieldRun('valley', assisted, { lock: true })
drop(outage, 0)
assert.ok(trimOutput(outage).lift > 0)
outage.ship.gyro = false
outage.gyropilot.state = 'blown'
advance(outage, tick)
assert.equal(outage.delivery.lock, undefined)
assert.equal(trimOutput(outage).lift, 0)
assert.equal(trimOutput(outage).roll, 0)
for (const key of ['isolate', 'replace', 'restore']) {
  assert.equal(service(outage, key), '')
  advance(outage, 2.1)
}
assert.ok(trimOutput(outage).lift > 0 && !outage.delivery.lock)
assert.equal(loadGauge(outage).rows.length, 2)

// No amount of assistance guarantees the ceiling, waives the parking
// rule or forgives leaving the circle on the very last exposed tick.
const high = fieldRun('ridge', assisted, { lock: true, level: 1579.8 })
const heavy = staged(high)
assert.equal(forecast(high).caution.limit, 'high')
assert.equal(requestRelease(high), '')
advance(high, (riskTicks + 1) * tick)
assert.equal(heavy.drop.failure.limit, 'high')
assert.equal(earned(high), 0)
const miss = fieldRun('valley', assisted)
drop(miss, 0)
const second = staged(miss, 1)
miss.ship.s += 400
assert.match(requestRelease(miss), /Outside circle/)
miss.ship.s -= 400
advance(miss, 0.25)
assert.equal(second.location, 'hook')
assert.equal(requestRelease(miss), '')
advance(miss, riskTicks * tick)
miss.ship.s += 400
advance(miss, tick)
assert.equal(second.drop.failure.step, second.drop.start + riskTicks)
assert.equal(second.location, 'lost')
miss.ship.s -= 400
delete miss.airCrane
advance(miss, 3.2)
drop(miss, 2)
assert.equal(miss.balance - miss.job.terms.opening, 440)
assert.deepEqual(statement(restore(record(miss))).map((c) => c.earned), [180, 0, 260])
console.log('S04 · matched Valley and Ridge loads, peaks, list, fuel, scoring, power, abort, resale and reload.')
