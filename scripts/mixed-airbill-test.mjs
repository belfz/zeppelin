import assert from 'node:assert/strict'
import { fieldWork } from '../src/passage/drop/crane.js'
import { loadGauge } from '../src/passage/drop/load-gauge.js'
import { earned, feeFor, remaining, suspend } from '../src/passage/drop/release.js'
import { paymentNote, portChoices } from '../src/passage/drop/return.js'
import { payDrops, statement, validAirbill } from '../src/passage/drop/tally.js'
import { weigh } from '../src/passage/trim.js'
import { advance } from './dispatch-fixture.mjs'
import { atField, record, restore, tamper } from './drop-fixture.mjs'
import { recover } from '../src/passage/settlement.js'
import { rigCrane } from './field-pilot.mjs'
import { sendCase } from './tally-fixture.mjs'

const courier = (level) =>
  atField({ key: 'courier', scenario: 'calm', pads: ['P03', 'S05', 'P05'], level })

// Neither the empty hook nor the gauge should offer the instruments, even
// though their mass still affects the projected trim of both releases.
const r = courier()
r.helm = false
const h = rigCrane(r)
const skid = r.freight[2]
assert.equal(h.pickup, r.freight[0])
h.pose.x = skid.x
h.pose.y = skid.y
assert.equal(h.bay, skid.bay)
assert.equal(h.pickup, undefined)
assert.match(h.operate(), /aboard for Valdora/)
assert.match(h.goal.error, /aboard for Valdora/)
assert.equal(feeFor(r.job, skid.id), 0)
assert.equal(suspend(r, skid, h.pose), false)
assert.ok(h.detach())
r.upgrades.gauge = true
assert.deepEqual(
  loadGauge(r).rows.map((row) => row.after.payload),
  [820, 900],
)
assert.ok(validAirbill(r))
skid.rig = r.freight[0].rig
assert.equal(suspend(r, skid, h.pose), false)
assert.equal(validAirbill(r), false)

// Release in reverse manifest order. The lift after release carries the
// ship above the ceiling on the high passes, costing just those fees.
for (const losses of [0, 1, 2]) {
  const trip = courier(losses === 2 ? 1599 : 1550)
  const through = structuredClone(trip.freight[2])
  const [first, second] = trip.job.lots
  assert.equal(trip.trim.payload, 1300)
  advance(trip, 20)
  sendCase(trip, 1)
  assert.deepEqual(remaining(trip), [trip.freight[0]])
  assert.equal(trip.trim.payload, 900)
  assert.equal(trip.balance, 0)
  assert.equal(payDrops(trip), false)
  assert.ok(trip.dropTarget)
  assert.equal(trip.toggleTarget(), false)
  assert.equal(trip.selectPort('seeburg'), false)
  assert.ok(trip.dropTarget)
  assert.deepEqual(restore(record(trip)).freight, trip.freight)
  tamper(trip, (s) => (s.delivery.direct = true))
  if (losses === 1) trip.ship.altitude = trip.ship.setAltitude = 1599
  advance(trip, 28.78)
  sendCase(trip, 0)
  const fees = [losses ? 0 : first.fee, losses === 2 ? 0 : second.fee]
  assert.deepEqual(
    statement(trip).map((line) => line.earned),
    fees,
  )
  assert.equal(trip.balance, fees[0] + fees[1])
  assert.ok(trip.delivery.paidAt != null)
  assert.equal(payDrops(trip), false)
  assert.equal(trip.dropTarget, null)
  assert.equal(trip.fix.destination.id, 'valdora')
  assert.equal(portChoices(trip, 'load'), '')
  const resumed = restore(record(trip))
  assert.equal(resumed.balance, trip.balance)
  assert.equal(payDrops(resumed), false)
  assert.equal(resumed.selectPort('falkenau'), false)
  tamper(trip, (s) => s.balance++)
  tamper(trip, (s) => (s.delivery.paidAt += 110))
  tamper(trip, (s) => {
    delete s.delivery.paidAt
  })
  assert.ok(recover(resumed))
  const receipt = resumed.receipts[0]
  assert.equal(receipt.airdrop, fees[0] + fees[1])
  assert.equal(receipt.fee, 0)
  assert.equal(receipt.balance, Math.max(0, receipt.airdrop - receipt.bunker))
  assert.deepEqual(restore(record(resumed)).receipts, resumed.receipts)
  tamper(resumed, (s) => s.receipts[0].calls[0].field.cases[0].earned++)
  tamper(resumed, (s) => s.receipts[0].calls[0].field.cases.pop())
  tamper(resumed, (s) => (s.receipts[0].calls[0].field.paidAt = 0))
  tamper(resumed, (s) => s.receipts[0].airdrop++)
  assert.equal(remaining(trip).length, 0)
  assert.equal(fieldWork(trip), false)
  assert.deepEqual(trip.freight[2], through)
  assert.deepEqual(trip.trim, weigh([through], trip.fuel, trip.ballast))
  const note = { hidden: true }
  paymentNote(note, trip)
  assert.ok(note.innerHTML.includes(2 - losses + ' of 2 delivered'))
  assert.match(note.innerHTML, /Next stop · Valdora/)
  assert.doesNotMatch(note.innerHTML, /Case 3|data-port|return airport/)
  trip.freight[2].location = 'delivered'
  assert.equal(validAirbill(trip), false)
  assert.equal(earned(trip), fees[0] + fees[1])
}
console.log(
  'Verified mixed loads, sealed through freight, partial and zero payouts and the onward mast.',
)
