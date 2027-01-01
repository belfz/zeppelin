import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { consume, estimate, flow, fuelCharge, fuelPlan, reserveKg } from '../src/passage/accounts.js'
import { limits } from '../src/passage/airship.js'
import { requestRelease, riskTicks, without } from '../src/passage/drop/release.js'
import { recordTrade } from '../src/passage/equipment-ledger.js'
import { specification } from '../src/passage/fitting.js'
import { Handling } from '../src/passage/handling.js'
import { forecastFor, offers, quotation, stowageProblem } from '../src/passage/logistics.js'
import { alongside, fromYard, masts, pin } from '../src/passage/mooring.js'
import { ports, route, tick } from '../src/passage/route.js'
import { recover, settle } from '../src/passage/settlement.js'
import { commitPlacement } from '../src/passage/stowage.js'
import { advice } from '../src/passage/trim-assist.js'
import { balance, weigh } from '../src/passage/trim.js'
import { advance, checks, nav, plan } from './dispatch-fixture.mjs'
import { atField, bays, record, restore, staged, tamper } from './drop-fixture.mjs'
import { fuelWorkshop, tradeTank } from './fuel-fixture.mjs'
import { flyToMast } from './tally-fixture.mjs'

const near = (a, b, tolerance = 1e-7) => assert.ok(Math.abs(a - b) < tolerance, a + ' != ' + b)
const capacities = [4100, 4500, 5300]
assert.equal(reserveKg, 500)
assert.equal(balance.maxMass - balance.tare, 7100)
assert.throws(() => recordTrade(fuelWorkshop(0), 'tank-2', 'buy', 2800), /equipment/)

function load(r) {
  for (const [i, id] of r.job.manifest.entries())
    assert.equal(commitPlacement(plan, r, id, bays[i], 0), '')
  r.helm = r.sealed = true
  assert.equal(stowageProblem(r), '')
}
function depart(r) {
  assert.equal(r.leave(checks), '')
  advance(r, 11)
  assert.equal(r.phase, 'cruise')
}

// Short final for the two other offices. The yard must actually capture
// the ship and invoice the previous order before the next one is legal.
function dock(r) {
  Object.assign(r.ship, alongside(r.to), fromYard(masts[r.to], -pin - 32), {
    airspeed: 3,
    climb: 0,
    turn: 0,
    pitchRate: 0,
  })
  r.setCompression(1)
  assert.equal(r.order('line'), '')
  advance(r, 17)
  assert.equal(r.phase, 'secured')
  const kg = Math.round(r.job.terms.fuel - r.fuel)
  const { receipt } = settle(r, r.job.id)
  assert.equal(receipt.kg, kg)
  assert.equal(receipt.bunker, fuelCharge(kg))
  assert.equal(r.fuel, specification(r.upgrades).capacity)
  return receipt
}

// Six ordered port pairs for each mast job and three origins for each
// field. Use the actual booking, signed terms, placements and snapshots.
let combinations = 0
for (const [grade, capacity] of capacities.entries()) {
  for (const from of Object.keys(ports)) {
    const yard = fuelWorkshop(grade)
    if (yard.port !== from) {
      assert.equal(yard.book('optics', plan, from), '')
      load(yard)
      depart(yard)
      dock(yard)
    }
    const checkpoint = record(yard, 'port')
    assert.equal(yard.port, from)
    assert.equal(yard.fuel, capacity)
    tamper(yard, (s) => s.fuel--)
    for (const { key, site } of Object.values(offers)) {
      for (const to of site ? [undefined] : Object.keys(ports).filter((p) => p !== from)) {
        const r = restore(checkpoint)
        const q = quotation(key, from, to)
        const forecast = fuelPlan(q, r.upgrades)
        const fill = key === 'machinery' && grade === 2 ? 4500 : capacity
        assert.equal(forecast.capacity, capacity)
        assert.equal(forecast.fuel, fill)
        assert.equal(forecast.headroom, 7100 - fill - q.mass)
        const demand = flow(route.cruise / limits.ahead, q.mass)
        near(forecast.rangeKm, ((fill - 500) * 108) / demand)
        assert.equal(r.book(key, plan, to), '')
        assert.equal(r.job.terms.fuel, fill)
        assert.equal(r.fuel, fill)
        assert.deepEqual(r.job.terms.expected, estimate(q, forecastFor(q)))
        assert.deepEqual(restore(record(r)).job, r.job)
        load(r)
        assert.equal(r.trim.margin, forecast.headroom)
        assert.equal(r.trim.mass, balance.tare + q.mass + fill)
        const stock = weigh(r.freight)
        assert.equal(r.trim.longitudinal, stock.longitudinal)
        assert.equal(r.trim.lateral, stock.lateral)
        assert.deepEqual(restore(record(r)).trim, r.trim)
        depart(r)
        assert.ok(r.fuel < fill && r.fuel > fill - 1)
        assert.equal(restore(record(r)).fuel, r.fuel)
        tamper(r, (s) => (s.fuel = fill + 0.01))
        combinations++
      }
    }
  }
}
assert.ok(combinations >= 63)

// A partially filled Mk II is right on the weight limit. The crane,
// suggested pair and actual departure still enforce all three axes.
const heavy = fuelWorkshop(2)
assert.equal(heavy.book('optics', plan), '')
load(heavy)
depart(heavy)
dock(heavy)
recordTrade(heavy, 'trim', 'buy', 280)
assert.equal(heavy.book('machinery', plan), '')
assert.equal(heavy.fuel, 4500)
tamper(heavy, (s) => s.fuel--)
tamper(heavy, (s) => (s.job.terms.fuel = s.fuel = 5300))
assert.throws(() => recordTrade(heavy, 'tank-2', 'sell', 2800, 1960), /equipment/)
const [a, b] = heavy.job.manifest
const tip = advice(plan, heavy, a, 0).best
assert.equal(tip.final.margin, 0)
const crane = new Handling(plan, { ...nav.access, moored: true, lashed: true, stop: 5 }, heavy)
assert.equal(crane.operate(), '')
crane.advance(5)
assert.equal(crane.goal.trim.margin, 1200)
Object.assign(crane.pose, plan.stations.P03)
const projected = crane.goal.trim
assert.equal(crane.operate(), '')
crane.advance(5)
assert.deepEqual(heavy.trim, projected)
assert.deepEqual(heavy.trim, tip.after)
for (const [bay, rotation, reason] of [['S02', 0, /Bow heavy/], ['P05', 1, /Port heavy/]]) {
  assert.equal(commitPlacement(plan, heavy, b, bay, rotation), '')
  assert.match(stowageProblem(heavy), reason)
}
assert.equal(commitPlacement(plan, heavy, b, 'S05', 0), '')
assert.deepEqual(heavy.trim, tip.final)
heavy.ballast = [{ mass: 1, x: balance.station, y: 0 }]
assert.match(stowageProblem(heavy), /Overweight by 1 kg/)
heavy.ballast = []
heavy.sealed = heavy.helm = true
depart(heavy)
consume(heavy, 3600)
assert.equal(heavy.trim.longitudinal, tip.final.longitudinal)
assert.equal(heavy.trim.lateral, tip.final.lateral)
const partial = dock(heavy)
assert.ok(partial.kg > 0 && partial.kg < 400)
assert.equal(restore(record(heavy, 'port')).balance, heavy.balance)
// Even an arithmetically balanced invoice cannot charge for the 800 kg
// that never left the yard with this manifest.
const excess = JSON.parse(record(heavy, 'port'))
const d = excess.state.receipts.at(-1)
d.kg = 4501
d.bunker = fuelCharge(d.kg)
d.net = d.fee + d.bonus - d.bunker
d.balance = excess.state.balance = d.opening + d.net
assert.throws(() => restore(JSON.stringify(excess)), /receipt supplies/)

// Save after separation, including a temporarily unbalanced pair. Fuel
// is metered on the freight remaining on the hook or in the hold.
function dropReturn(grade, key) {
  let r = atField({ carrier: fuelWorkshop(grade), key, scenario: forecastFor({ key }) })
  const { id, terms } = r.job
  const count = key === 'ridge' ? 1 : 3
  for (let i = 0; i < count; i++) {
    for (let n = 0; n < 320 && !r.station.parked; n++) advance(r, 0.1)
    const before = r.trim
    const item = staged(r, i)
    const after = without(r, item)
    const [x, y] = r.delivery.hatch
    near(r.trim.mass, before.mass)
    near(r.trim.longitudinal - after.longitudinal, (x - balance.station) * item.mass)
    near(r.trim.lateral - after.lateral, y * item.mass)
    assert.equal(requestRelease(r), '')
    const fuel = r.fuel
    advance(r, tick)
    near(fuel - r.fuel, (flow(r.ship.rpm, after.payload) * tick) / 3600)
    // The stock tank can move a needle by one gram·metre during this tick.
    near(r.trim.longitudinal, after.longitudinal, 0.0011)
    near(r.trim.lateral, after.lateral, 0.0011)
    near(r.trim.margin, after.margin + fuel - r.fuel)
    advance(r, riskTicks * tick)
    delete r.airCrane
    assert.equal(item.location, 'delivered')
    assert.ok(r.fuel > capacities[grade] - 1)
    if (!i) assert.ok(!r.trim.safe)
    const saved = restore(record(r))
    assert.deepEqual(saved.trim, r.trim)
    assert.deepEqual(saved.job.terms, terms)
    r = saved
  }
  const gross = r.job.lots.slice(0, count).reduce((sum, lot) => sum + lot.fee, 0)
  assert.equal(r.balance, terms.opening + (count === 3 ? gross : 0))
  if (key === 'valley') assert.ok(r.selectPort(r.from))
  const detour = key === 'alpine' && grade === 2
  if (detour) {
    // Meter a long detour without waiting out thousands of cruise ticks.
    consume(r, ((r.fuel - 495.25) * 3600) / flow(r.ship.rpm, 0))
    const rescue = restore(record(r))
    assert.ok(recover(rescue))
    assert.equal(rescue.balance, r.balance - fuelCharge(5300 - r.fuel))
    assert.equal(restore(record(rescue, 'port')).fuel, 5300)
  }
  const returning = restore(record(r))
  flyToMast(returning)
  const used = Math.round(terms.fuel - returning.fuel)
  const { receipt } = settle(returning, id)
  assert.equal(receipt.kg, used)
  assert.equal(receipt.bunker, fuelCharge(used))
  assert.equal(receipt.fee, gross)
  assert.equal(receipt.balance, terms.opening + gross - receipt.bunker)
  assert.equal(settle(returning, id).receipt, receipt)
  const yard = restore(record(returning, 'port'))
  assert.equal(yard.fuel, capacities[grade])
  if (!detour) return
  assert.ok(used > 4500)
  // Replay the high-burn invoice with its own fitting after both sales.
  for (const [grade, refund] of [[2, 1960], [1, 980]]) {
    const opening = yard.balance
    tradeTank(yard, 'tank-' + grade, 'sell')
    assert.equal(yard.balance, opening + refund)
    assert.equal(yard.fuel, capacities[grade - 1])
    const sold = restore(record(yard, 'port'))
    assert.deepEqual(sold.receipts, returning.receipts)
    assert.equal(sold.book('optics', plan), '')
    assert.equal(sold.job.terms.fuel, capacities[grade - 1])
    assert.equal(restore(record(sold)).balance, opening + refund)
  }
}
for (const grade of capacities.keys())
  for (const key of ['valley', 'alpine', 'ridge']) dropReturn(grade, key)

for (const file of ['passage/bookmarks/02-silver-pass', 'passage/bends/drop', 'scout/freight/01-workshop']) {
  const raw = readFileSync('docs/' + file + '.json', 'utf8')
  const { state } = JSON.parse(raw)
  const current = restore(record(restore(raw)))
  assert.equal(current.fuel, state.fuel)
  assert.deepEqual(current.job?.terms, state.job?.terms)
  assert.deepEqual(current.receipts, state.receipts)
}
console.log('Verified', combinations, 'fills, live trim, release saves, return charges, old bills and resale.')
