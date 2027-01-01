import assert from 'node:assert/strict'
import { currentFlow, estimate, flow, flowAt, fuelPlan, fullPowerRange } from '../src/passage/accounts.js'
import { damp, equip, fly, limits, motion, winds } from '../src/passage/airship.js'
import { refusal, slowAt, slowAhead } from '../src/passage/approach.js'
import { contactWatch } from '../src/passage/contact.js'
import { driveFor } from '../src/passage/drive.js'
import { recordTrade } from '../src/passage/equipment-ledger.js'
import { quote, specification } from '../src/passage/fitting.js'
import { alongside, fromYard, masts, pin } from '../src/passage/mooring.js'
import { airKmh } from '../src/passage/readings.js'
import { route, tick } from '../src/passage/route.js'
import { advance, checks } from './dispatch-fixture.mjs'
import { driveLeg, driveWorkshop } from './drive-fixture.mjs'
import { atField, consignment, record, restore, tamper } from './drop-fixture.mjs'
import { dock, tradeFitting } from './fuel-fixture.mjs'
import { sendCase } from './tally-fixture.mjs'

const near = (a, b, tolerance = 1e-7) => assert.ok(Math.abs(a - b) < tolerance, a + ' != ' + b)
const mk1 = ['engine-1']
const mk2 = [...mk1, 'tank-1', 'engine-2']
const kestrel = [...mk2, 'kestrel']
const albatross = [...mk2, 'albatross']
const builds = [
  [[], 122.4, 1],
  [mk1, 147.4, 1.1],
  [mk2, 172.4, 1.2, 1173],
  [kestrel, 192.4, 1.5, 938],
  [[...kestrel, 'clutch'], 192.4, 1.5, 938],
  [albatross, 162.4, 0.96, 1466],
  [[...albatross, 'governor'], 162.4, 0.96, 1466],
]
assert.equal(driveFor().ahead, limits.ahead)
assert.equal(driveFor({ phase: 'practice' }).grade, 0)
for (const ids of [mk2, ['tank-1', 'engine-1', 'engine-2'], ['tank-1', 'tank-2', ...mk1, 'engine-2']]) {
  const r = driveWorkshop()
  const cash = r.balance
  for (const id of ids) {
    const before = driveFor(r)
    tradeFitting(r, id)
    assert.notEqual(driveFor(r), before)
    assert.equal(driveFor(r), driveFor(r))
  }
  assert.equal(cash - r.balance, ids.includes('tank-2') ? 16200 : 13400)
  assert.equal(driveFor(r).speed, 172.4)
  assert.match(quote(r, 'tank-1', 'sell').error, /Engine Mk II/)
  assert.throws(() => recordTrade(r, 'tank-1', 'sell', 1400, 980), /equipment/)
  assert.deepEqual(driveFor(restore(record(r, 'port'))), driveFor(r))
}

// The telegraph keeps its decimal place when crossing whole speeds, the
// cruise detent and zero. The same formatter feeds the voyage chart.
for (const kmh of [121.1, 121, 120.9, 108.1, 108, 107.9, 18, 0.1, 0, -0.1, -8]) {
  assert.equal(airKmh(kmh / 3.6), kmh.toFixed(1))
}
assert.equal(airKmh(-0.001), '0.0')

// Preserve the stock curve all the way to 122.4 km/h. The governor has
// a flat detent around V and blends back into the ordinary curve.
for (const [ids, speed, factor, range] of builds) {
  const yard = driveWorkshop(...ids)
  const stats = specification(yard.upgrades)
  const drive = driveFor(yard)
  assert.equal(drive.speed, speed)
  assert.equal(drive.grade, !ids.length ? 0 : ids.includes('engine-2') ? 2 : 1)
  assert.equal(drive.kit, ids.find((id) => id === 'kestrel' || id === 'albatross'))
  assert.equal(airKmh(drive.ahead), speed.toFixed(1))
  if (range) assert.equal(Math.round(fullPowerRange(stats, 420)), range)
  assert.equal(fullPowerRange(stats, 420, 480), 0)
  for (const payload of [0, 420, 2600]) {
    const demand = (s) => flowAt(s, payload, stats)
    const stock = (s) => flow(Math.abs(s) / limits.ahead, payload)
    for (let s = -4; s <= limits.ahead; s += 0.25) {
      if (!ids.includes('governor') || Math.abs(s - route.cruise) >= 3.5) near(demand(s), stock(s))
      else if (Math.abs(s - route.cruise) <= 0.5) near(demand(s), stock(s) * 0.88)
      else assert.ok(demand(s) > stock(s) * 0.88 && demand(s) < stock(s))
    }
    for (const s of [26.5, 29.5, 30, 30.5, 33.5, limits.ahead, drive.ahead])
      near(demand(s - 1e-8), demand(s + 1e-8), 0.00001)
    for (const fraction of [0.25, 0.5, 0.75, 1]) {
      const s = limits.ahead + fraction * (drive.ahead - limits.ahead)
      const perKm = demand(s) / (s * 3.6)
      near(perKm, (flow(1, payload) / 122.4) * (1 + fraction * (factor - 1)))
    }
  }
}
const bigTank = driveFor(driveWorkshop(...mk2, 'tank-2'))
near(fullPowerRange(bigTank, 2600), (4000 * 122.4) / (flow(1, 2600) * 1.2))

// Cross a five-kilometre ground gate at a steady order, interpolating just
// the last fixed tick. Check the booked route against the measured fuel,
// including the extra air distance to hold a track across the wind.
function measuredLeg(ids, scenario, rate, speed) {
  const r = driveLeg(driveWorkshop(...ids), { speed, scenario, rate })
  const { ship: a, fuel, job } = r
  const start = a.s
  const along = Math.sqrt(speed ** 2 - r.wind.t ** 2)
  near(motion(a, r.wind).s, along)
  near(motion(a, r.wind).t, 0)
  const metres = 5000
  advance(r, Math.floor(metres / (along * rate * tick)) * tick)
  const before = r.fuel
  const margin = metres - (a.s - start)
  assert.ok(margin >= -1e-6 && margin < along * rate * tick + 1e-6)
  advance(r, tick)
  const spent = fuel - before + ((before - r.fuel) * margin) / (along * rate * tick)
  near(a.t, 0)
  near(a.airspeed, speed)
  near(a.rpm, speed / driveFor(r).ahead)
  near(spent, (currentFlow(r) * metres) / (along * 3600))
  const cost = (s) => estimate(job, scenario, undefined, undefined, r.upgrades, s)
  const expected = cost(speed)
  assert.equal(expected.kg, Math.round((spent * route.length) / metres))
  if (speed === route.cruise) assert.deepEqual(expected, job.terms.expected)
  else assert.deepEqual(expected, cost(100))
  assert.equal(cost(Math.abs(r.wind.t)), null)
  return spent
}
let comparisons = 0
for (const [ids, maximum, factor] of builds) {
  for (const speed of [route.cruise, maximum / 3.6]) {
    const calm = measuredLeg(ids, 'quiet', 1, speed)
    const wind = measuredLeg(ids, 'wind', 1, speed)
    near(measuredLeg(ids, 'quiet', 20, speed), calm)
    near(measuredLeg(ids, 'wind', 20, speed), wind)
    assert.ok(wind > calm)
    const demand =
      speed === route.cruise
        ? (flow(route.cruise / limits.ahead, 420) * (ids.includes('governor') ? 0.88 : 1)) / 108
        : (flow(1, 420) * factor) / 122.4
    near(calm / 5, demand)
    comparisons += 4
  }
}

// Hold the same forward control from the V detent to within 0.05 m/s
// of the rating. Spooling to full RPM must not bill full speed early.
function accelerate(ids, rate, scenario) {
  const r = driveLeg(driveWorkshop(...ids), { rate, scenario })
  const { ahead } = driveFor(r)
  const start = r.steps
  advance(r, 4, { throttle: 1 })
  assert.equal(r.ship.order, ahead)
  assert.ok(r.ship.rpm > 0.97 && r.ship.airspeed < ahead - 10)
  const before = r.fuel
  advance(r, tick)
  near(before - r.fuel, (flowAt(r.ship.airspeed, 420, driveFor(r)) * rate * tick) / 3600, 1e-10)
  while (r.ship.airspeed < ahead - 0.05 && r.steps - start < 1800) advance(r, tick, { throttle: 1 })
  assert.ok(r.ship.airspeed >= ahead - 0.05)
  const elapsed = (r.steps - start) * tick
  assert.equal(r.order('cruise'), '')
  assert.equal(r.ship.order, route.cruise)
  advance(r, 38)
  near(r.ship.airspeed, route.cruise, 0.00001)
  near(r.ship.rpm, route.cruise / ahead)
  return elapsed
}
for (const rate of [1, 20]) {
  for (const scenario of ['quiet', 'wind']) {
    const normal = accelerate(kestrel, rate, scenario)
    const quick = accelerate([...kestrel, 'clutch'], rate, scenario)
    near(quick / normal, 0.70, 0.006)
  }
  // The Kestrel can reach a ridge in the next 16 s which the standard
  // Mk II cannot. Both the probe and its broad test need the fitted speed.
  for (const parts of [mk2, [...kestrel, 'clutch']]) {
    const yard = driveWorkshop(...parts)
    const r = driveLeg(yard, { rate, speed: driveFor(yard).ahead })
    const barrier = r.ship.s + 125 + 50 * 16 * rate
    let west
    const relief = {
      ceiling(minS) {
        west = minS
        return 4000
      },
    }
    const watch = contactWatch(relief, {
      height: (s) => (s >= barrier ? 4000 : 0),
      sample: () => ({}),
    })
    const warning = watch.forecast(r, motion(r.ship, r.wind), { throttle: 1 })
    near(west, r.ship.s - 150 - 2 * driveFor(r).ahead * 16 * rate)
    assert.equal(!!warning, parts.includes('kestrel'))
  }
}

// A mast approach, backing out, and stopping all respond exactly as
// before. Only the RPM dial depends on the maximum available ahead.
function manoeuvre(tuning) {
  const a = equip({ s: 0, t: 0, altitude: 900, heading: 120, pitch: 0, roll: 0 }, 3, tuning)
  const path = []
  for (const [throttle, steer, lift, frames] of [[1, 1, 0, 50], [-1, 0, -1, 120], [0, -1, 0, 240]]) {
    for (let i = 0; i < frames; i++) {
      fly(a, { throttle, steer, lift }, winds.crosswind, tick, tick, tuning)
      assert.ok(a.airspeed < 10)
      const { rpm, ...fix } = a
      path.push(fix)
    }
  }
  assert.equal(a.order, limits.astern)
  assert.ok(a.airspeed < 0)
  return path
}
const original = manoeuvre(limits)
for (const [ids] of builds) assert.deepEqual(manoeuvre(driveFor(driveWorkshop(...ids))), original)

// The yard uses the same absolute power to back out. Its go-around
// must also normalise RPM, even if it starts above the stock maximum.
let astern
for (const ids of [[], mk2, kestrel]) {
  const r = consignment({ carrier: driveWorkshop(...ids), key: 'optics', docked: true })
  const { ahead } = driveFor(r)
  r.sealed = true
  assert.equal(r.leave(checks), '')
  advance(r, 5)
  assert.equal(r.ship.airspeed, -3.2)
  astern ??= r.ship.rpm * ahead
  near(r.ship.rpm * ahead, astern)
  advance(r, 6)
  Object.assign(r.ship, alongside(r.to), fromYard(masts[r.to], -pin - 1800))
  r.ship.altitude += 24
  equip(r.ship, ahead, driveFor(r))
  r.setCompression(1)
  assert.equal(r.order('wave'), '')
  advance(r, tick)
  near(r.ship.rpm, damp(1, r.ship.airspeed / ahead, 1.8, tick))
}

// On a heavy final, braking at the old 400 m call from a racing order
// would shoot past the pin. Allow four seconds to answer the new call,
// then require the original line window at both clock settings.
for (const [ids] of builds) {
  for (const rate of [1, 20]) {
    const r = driveLeg(driveWorkshop(...ids), { key: 'machinery', scenario: 'wind' })
    const drive = driveFor(r)
    const a = r.ship
    assert.equal(slowAt(a), 400)
    Object.assign(a, alongside(r.to), { pitchRate: 0 })
    equip(a, drive.grade ? drive.ahead : route.cruise, drive)
    const call = slowAt(a)
    Object.assign(a, fromYard(masts[r.to], -pin - call))
    r.setCompression(rate)
    advance(r, 4)
    assert.equal(r.order('slow'), '')
    assert.equal(a.order, slowAhead)
    for (let n = 0; n < 1800 && r.approach.along > 58; n++) advance(r, 0.1)
    assert.equal(refusal(r.approach), '')
    assert.equal(r.order('line'), '')
    advance(r, 17)
    assert.equal(r.phase, 'secured')
  }
}

// Releasing a case reduces the load term immediately, even before a
// new full-power leg. Restore the remaining manifest from its real save.
{
  const r = atField({ carrier: driveWorkshop(...kestrel) })
  for (let i = 0; i < 320 && !r.station.parked; i++) advance(r, 0.1)
  const first = sendCase(r, 0)
  assert.equal(first.location, 'delivered')
  const saved = restore(record(r))
  assert.equal(saved.trim.payload, saved.job.mass - first.mass)
  saved.helm = true
  saved.toggleTarget()
  advance(saved, 65, { throttle: 1 })
  const drive = driveFor(saved)
  near(saved.ship.airspeed, drive.ahead, 0.00001)
  near(currentFlow(saved), flowAt(saved.ship.airspeed, saved.trim.payload, drive))
  assert.ok(currentFlow(saved) < flowAt(saved.ship.airspeed, saved.job.mass, drive))
}

// No extra save fields. Reload each full-power order under the receipts
// actually in force and reject an overrun on either dial independently.
for (const [ids, maximum] of builds) {
  const r = driveLeg(driveWorkshop(...ids), { speed: maximum / 3.6, rate: 20 })
  const saved = restore(record(r))
  assert.deepEqual(saved.ship, r.ship)
  assert.deepEqual(driveFor(saved), driveFor(r))
  for (const axis of ['order', 'airspeed']) tamper(r, (s) => (s.ship[axis] += 0.0001))
  advance(r, 2, { throttle: -1 })
  advance(saved, 2, { throttle: -1 })
  assert.deepEqual(saved.ship, r.ship)
  assert.equal(saved.fuel, r.fuel)
}

// Change branches on the same account. Resale has to clear the cache,
// honour the old governor quote on its invoice, and restore the old cap.
{
  const r = driveWorkshop(...kestrel, 'clutch')
  const race = driveFor(r)
  assert.throws(() => recordTrade(r, 'kestrel', 'sell', 5000, 3500), /equipment/)
  assert.throws(() => recordTrade(r, 'albatross', 'buy', 5000), /equipment/)
  for (const id of ['clutch', 'kestrel']) tradeFitting(r, id, 'sell')
  assert.equal(driveFor(r).speed, 172.4)
  assert.equal(driveFor(r).accelerationTime, 1)
  const fork = restore(record(r, 'port'))
  tradeFitting(fork, 'albatross')
  tradeFitting(fork, 'governor')
  const economy = driveFor(fork)
  assert.equal(economy.cruiseBurn, 0.88)
  assert.equal(economy.accelerationTime, 1)
  const active = driveLeg(fork, { speed: economy.ahead })
  const { job } = active
  const regular = estimate(job, active.scenario)
  const signed = job.terms.expected
  assert.ok(signed.kg < regular.kg)
  near(fuelPlan(job, active.upgrades).rangeKm, (4000 * 108) / (flow(30 / 34, 420) * 0.88))
  tamper(active, (s) => (s.ship.airspeed = race.ahead))
  tamper(active, (s) => (s.job.terms.expected = regular))
  const resumed = restore(record(active))
  const bill = dock(resumed)
  assert.deepEqual(bill.expected, signed)
  assert.throws(() => recordTrade(resumed, 'albatross', 'sell', 5000, 3500), /equipment/)
  for (const id of ['governor', 'albatross', 'engine-2']) tradeFitting(resumed, id, 'sell')
  assert.equal(driveFor(resumed).speed, 147.4)
  assert.equal(driveFor(resumed).cruiseBurn, 1)
  const sold = restore(record(resumed, 'port'))
  assert.deepEqual(sold.receipts.at(-1), bill)
  tamper(sold, (s) => (s.receipts.at(-1).expected = regular))
  driveLeg(sold)
  assert.deepEqual(sold.job.terms.expected, regular)
  advance(sold, 42, { throttle: 1 })
  near(sold.ship.airspeed, 147.4 / 3.6)
  assert.equal(sold.ship.order, 147.4 / 3.6)
  tamper(sold, (s) => (s.ship.order = economy.ahead))
  dock(sold)
  tradeFitting(sold, 'engine-1', 'sell')
  const stock = restore(record(sold, 'port'))
  assert.equal(driveFor(stock).grade, 0)
  assert.equal(driveFor(stock).kit, undefined)
  driveLeg(stock)
  advance(stock, 5, { throttle: 1 })
  assert.equal(stock.ship.order, limits.ahead)
  tamper(stock, (s) => (s.ship.order = 147.4 / 3.6))
}
console.log('Verified', comparisons, 'matched legs, clutch, economy, handling, forecast, saves and resale.')
