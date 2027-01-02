import assert from 'node:assert/strict'
import { advance, checks, plan, unloadDue } from './dispatch-fixture.mjs'
import { repair, spill } from './breakage-fixture.mjs'
import { flyDeparture } from './departure-fixture.mjs'
import { flyToMast } from './tally-fixture.mjs'
import { atField, staged, restore, record } from './drop-fixture.mjs'
import { equipped, rig } from './boreas-fixture.mjs'
import { inbound, measure, collect, levelOff, release } from './field-pilot.mjs'
import { forecast } from '../src/passage/drop/plot.js'
import { requestRelease, earned, riskTicks } from '../src/passage/drop/release.js'
import { fitBoreas, lockOf } from '../src/passage/drop/boreas.js'
import { recover, settle } from '../src/passage/settlement.js'
import { commitPlacement } from '../src/passage/stowage.js'
import { tick } from '../src/passage/route.js'

// Fly both variants from Seeburg through the receiving winch. The
// captain leaves the wheel, drives the motors, restores on the losing
// leg, and earns one and three. No assignments of position or verdict.
for (const reason of ['radius', 'high']) {
  let r = inbound({ lead: reason === 'radius' ? 314 : 0 })
  release(r, 0, { walk: 37 })
  assert.equal(earned(r), 180)
  if (reason === 'high') levelOff(r, 1598.2)
  const warning = release(r, 1, { delay: reason === 'radius' ? 7 : 0 })
  assert.equal(warning[0], 'caution')
  assert.match(warning[2], reason === 'radius' ? /Drifting out/ : /ceiling/)
  r = restore(record(r))
  assert.equal(earned(r), 180)
  assert.equal(r.freight[1].drop.failure.limit, reason)
  r.helm = true
  if (reason === 'radius') {
    const frozen = record(r)
    r.pause(true)
    advance(r, 16)
    r.pause(false)
    assert.equal(record(r), frozen)
    assert.equal(r.order('cruise'), '')
    assert.equal(r.order('plot'), '')
    for (let i = 0; r.station.range > 175 && i < 300; i++) advance(r, 0.1)
    assert.equal(r.order('slow'), '')
    advance(r, 20)
  } else {
    assert.equal(r.order('pattern'), '')
    advance(r, 12)
  }
  release(r, 2, { walk: 37 })
  assert.equal(earned(r), 440)
  const receipt = collect(r)
  assert.equal(receipt.fee, 440)
  assert.deepEqual(
    receipt.cases.map((c) => c.earned),
    [180, 0, 260],
  )
  assert.equal(receipt.cases[1].failure.limit, reason)
  assert.equal(restore(record(r)).receipts[0].fee, 440)
}

// A high hover can lose all three, and the same captain can accept
// ordinary mast freight without a deposit or a new game.
const retry = inbound()
levelOff(retry, 1598.75)
for (let i = 0; i < 3; i++) release(retry, i, { walk: 16 })
const loss = collect(retry)
assert.equal(loss.fee, 0)
assert.ok(loss.cases.every((c) => c.failure?.limit === 'high'))
assert.equal(loss.balance, 0)
assert.equal(loss.relief, -loss.net)
assert.equal(retry.book('optics', plan), '')
assert.equal(retry.delivery, null)
assert.equal(commitPlacement(plan, retry, retry.job.manifest[0], 'P03', 0), '')
retry.helm = retry.sealed = true
assert.equal(retry.leave(checks), '')
flyDeparture(retry)
spill(retry)
flyToMast(retry)
assert.match(settle(retry, retry.job.id).error, /broken crate/)
repair(retry)
unloadDue(retry)
assert.ok(settle(retry, retry.job.id).receipt.net >= 300)
assert.equal(fitBoreas(retry, 1), '')
assert.equal(restore(record(retry)).receipts.length, 2)

// Fly the same deliberate descent in both collision modes. The first
// fee remains pending in the save. Recovery forfeits the job and keeps
// the earlier receipts and paid-for regulator.
const partial = inbound({ carrier: equipped(2) })
assert.equal(partial.order('boreas'), '')
release(partial, 0, { walk: 37 })
partial.helm = true
const between = record(partial)
for (const enabled of [false, true]) {
  const r = restore(between)
  assert.ok(lockOf(r))
  r.setCrash(enabled)
  for (let i = 0; i < 420 && !r.impact && !r.assisting; i++) advance(r, 1, { lift: -1 })
  assert.equal(!!r.impact, enabled)
  assert.equal(r.assisting, !enabled)
  assert.ok(!lockOf(r))
  if (!enabled) {
    assert.ok(r.clearance > 0)
    assert.equal(earned(r), 180)
    continue
  }
  assert.ok(recover(r))
  const recovered = restore(record(r))
  assert.equal(recovered.delivery, null)
  assert.equal(recovered.freight.length, 0)
  assert.equal(recovered.balance, partial.balance)
  assert.deepEqual(recovered.upgrades, partial.upgrades)
  assert.deepEqual(recovered.receipts, partial.receipts)
  assert.equal(recovered.book('valley', plan), '')
  assert.notEqual(recovered.job.id, partial.job.id)
  assert.equal(earned(restore(between)), 180)
}

// Isolate a downward crossing within the first few ticks. Momentum can
// carry the keel below the floor even when the new lift will reverse it.
const falling = atField()
advance(falling, 4)
Object.assign(falling.ship, { altitude: 1500.2, climb: -4.5, holdAltitude: false })
const load = staged(falling)
assert.equal(forecast(falling).caution.limit, 'low')
assert.equal(requestRelease(falling), '')
advance(falling, 5.3)
assert.ok(falling.ship.altitude > 1500)
assert.equal(load.drop.failure.limit, 'low')

// Estimate the peak displacement, not just the end of inflation.
const peaks = []
for (const grade of [0, 1, 2]) {
  const r = rig(grade, { key: 'valley', phase: 19 })
  advance(r, 3.8)
  if (grade) assert.equal(r.order('boreas'), '')
  const item = staged(r)
  const before = structuredClone([r.ship, r.delivery, item])
  const p = forecast(r)
  assert.deepEqual([r.ship, r.delivery, item], before)
  assert.equal(requestRelease(r), '')
  let peak = r.ship.altitude
  for (let j = 0; j <= riskTicks; j++) {
    advance(r, tick)
    peak = Math.max(peak, r.ship.altitude)
  }
  assert.ok(Math.abs(peak - p.lift.peak) < 0.01)
  assert.ok(peak > r.ship.altitude)
  peaks.push(peak)
}
assert.ok(peaks[0] > peaks[1] && peaks[1] > peaks[2])

// A narrow but genuine manual solution. Come farther into the circle
// before matching, bias the telegraph slightly upwind, walk the deck
// and wait through each gust. The regulator remains uninstalled.
const expert = inbound({ key: 'ridge', reaction: 1.85 })
const { metrics } = measure(expert, { power: 10 })
assert.equal(metrics.delivered, 3)
assert.ok(metrics.away > 120)
assert.equal(metrics.fee, 2160)
assert.equal(expert.upgrades.boreas, undefined)
console.log(
  'Full airdrops · two 440 ℳ recoveries, loss and rebooking, impact recovery, altitude forecast and unaided Ridge success.',
)
