import assert from 'node:assert/strict'
import { missionTime } from '../src/voyage-clock.js'
import { equip } from '../src/passage/airship.js'
import { acknowledgeCrash, breakCrate } from '../src/passage/breakage.js'
import { castTime, FreightRun } from '../src/passage/freight.js'
import { alongside, fromYard, masts, pin } from '../src/passage/mooring.js'
import { passengerCount, passengerGroups, ticketsAtMast } from '../src/passage/passengers.js'
import { settle } from '../src/passage/settlement.js'
import { commitPlacement } from '../src/passage/stowage.js'
import { repair } from './breakage-fixture.mjs'
import { advance, checks, plan, terrain, unloadDue } from './dispatch-fixture.mjs'
import { record, restore, tamper } from './drop-fixture.mjs'

// A delayed cargo repair tests the boundary between the passenger office
// and the warehouse. Use a short final for each mast. express-trial flies
// the same service over the full distance, including the active layover.
function capture(r, damaged) {
  r.sealed = r.helm = true
  assert.equal(r.leave(checks), '')
  advance(r, castTime)
  assert.equal(r.phase, 'cruise')
  if (damaged) {
    advance(r, 1)
    assert.ok(breakCrate(r))
    assert.ok(acknowledgeCrash(r))
  }
  r.ship = equip({ ...alongside(r.to), ...fromYard(masts[r.to], -pin - 32) }, 3)
  r.rate = r.effectiveRate()
  assert.equal(r.order('line'), '')
  const balance = r.balance
  advance(r, 1)
  assert.equal(r.balance, balance)
  advance(r, 16)
  assert.equal(r.phase, 'secured')
}

let r = new FreightRun({ from: 'falkenau', skySeed: 13824 }, terrain)
assert.equal(r.book('lakes', plan), '')
const { id, manifest } = r.job
assert.equal(passengerCount(r.job), 8)
assert.equal(passengerGroups(r.job)[0].departed, undefined)
assert.equal(commitPlacement(plan, r, manifest[0], 'P03', 0), '')
assert.equal(commitPlacement(plan, r, manifest[1], 'S05', 0), '')
advance(r, 41)
const off = missionTime(r.clock)
capture(r, false)
assert.equal(r.balance, 0)
assert.equal(passengerCount(r.job), 8)
unloadDue(r)
const { exchange } = settle(r, id)
assert.equal(exchange.fares, undefined)
assert.equal(exchange.departed, off)
r = restore(record(r))
const departure = passengerGroups(r.job)[0]
assert.equal(departure.departed, off)
assert.equal(passengerCount(r.job), 8)
assert.equal(commitPlacement(plan, r, r.job.manifest[1], 'P03', 0), '')
r.clock.setCalendar(Date.UTC(1948, 3, 5))
advance(r, 50)
assert.equal(passengerGroups(r.job)[0].departed, off)
tamper(r, (s) => s.job.route.passengers[0].tickets++)
tamper(r, (s) => s.job.route.passengers[0].minutes++)
tamper(r, (s) => (s.job.route.passengers[0].to = 1))
capture(r, true)
const [fare] = ticketsAtMast(r.job)
assert.equal(fare.departed, off)
assert.equal(fare.net, 798)
assert.equal(passengerCount(r.job), 0)
assert.equal(r.balance, exchange.balance + fare.net)
assert.ok(settle(r, id).error)
r.helm = false
r = restore(record(r))
assert.equal(r.balance, exchange.balance + fare.net)
assert.equal(passengerCount(r.job), 0)
tamper(r, (s) => (s.balance += fare.net))
advance(r, 90)
repair(r)
unloadDue(r)
const { receipt } = settle(r, id)
assert.equal(receipt.tickets, fare.net)
assert.deepEqual(receipt.calls[1].fares, [fare])
assert.equal(receipt.fee, 1295)
assert.equal(receipt.balance, receipt.tickets + receipt.fee - receipt.bunker)
assert.deepEqual(settle(r, id).receipt, receipt)
const done = restore(record(r, 'port'))
assert.equal(passengerCount(done.job), 0)
assert.deepEqual(done.receipts, [receipt])
tamper(r, (s) => s.receipts[0].tickets++)
tamper(r, (s) => s.receipts[0].calls[1].fares[0].net++)
tamper(r, (s) => s.receipts[0].calls[1].fares[0].minutes++)
tamper(r, (s) => s.receipts[0].calls[1].fares[0].departed++)
assert.equal(done.book('cable', plan), '')
assert.equal(passengerCount(done.job), 0)
assert.equal(restore(record(done)).balance, receipt.balance)
console.log(
  'Verified through passengers, booked time, secure disembarkation, delayed unloading and ticket replay.',
)
