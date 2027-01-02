import assert from 'node:assert/strict'
import { breakCrate, acknowledgeCrash, brokenCase } from '../src/passage/breakage.js'
import { earned } from '../src/passage/drop/release.js'
import { legOrder, publish } from '../src/passage/itinerary.js'
import { passengerCount, ticketTotal, ticketsAtMast } from '../src/passage/passengers.js'
import { dueCargo, receiving, receiveCase } from '../src/passage/receiving.js'
import { delivered, recover, settle, surrender } from '../src/passage/settlement.js'
import { cannotSave } from '../src/passage/snapshot.js'
import { repair } from './breakage-fixture.mjs'
import { advance, unloadDue } from './dispatch-fixture.mjs'
import { restore, record, tamper } from './drop-fixture.mjs'
import { secured, shortFinal } from './receiving-run.mjs'

const reload = (r) => restore(record(r))
const fakeHandoff = (item) =>
  Object.assign(item, { location: 'delivered', bay: null, x: null, y: null, z: null, rotation: 0 })

// Either order, any length of pause at the mast, one freight fee and one bill.
for (const index of [0, 1]) {
  const r = secured('post')
  const { id, manifest, captured } = r.job
  const { balance, fuel } = r
  assert.ok(receiving(r))
  assert.equal(surrender(r), false)
  assert.equal(recover(r), false)
  assert.match(settle(r, id).error, /Unload 2/)
  assert.deepEqual(delivered(r, r.job), [])
  assert.equal(cannotSave(r), '')
  assert.match(cannotSave(r, true), /crane/)
  const first = r.freight[index]
  assert.equal(receiveCase(r, { ...first }), false)
  assert.ok(receiveCase(r, first))
  assert.equal(receiveCase(r, first), false)
  assert.equal(r.trim.payload, r.job.mass - first.mass)
  assert.match(settle(r, id).error, /Unload 1/)
  assert.equal(r.balance, balance)
  assert.equal(r.receipts.length, 0)
  assert.deepEqual(delivered(r, r.job), [first.id])
  tamper(r, (s) => s.balance++)
  tamper(r, (s) => s.freight[index].mass++)
  tamper(r, (s) => (s.freight[index].x = 0))
  tamper(r, (s) => (s.freight[1 - index].id = first.id))
  tamper(r, (s) => fakeHandoff(s.freight[1 - index]))
  const next = reload(r)
  advance(next, 90)
  assert.equal(next.fuel, fuel)
  assert.equal(next.job.captured, captured)
  assert.deepEqual(dueCargo(next), [r.freight[1 - index]])
  assert.equal(receiveCase(next, next.freight[index]), false)
  unloadDue(next)
  assert.equal(next.trim.payload, 0)
  assert.equal(receiving(next), false)
  const { receipt } = settle(next, id)
  assert.deepEqual(receipt.manifest, manifest)
  assert.equal(receipt.fee, 660)
  assert.equal(receipt.mass, 1040)
  assert.equal(receipt.captured, captured)
  assert.ok(receipt.utc > captured)
  assert.equal(settle(next, id).receipt, receipt)
  assert.equal(reload(next).balance, balance + receipt.net)
  assert.equal(next.receipts.length, 1)
}

// The same signed service survives a stop. A through item can never be
// marked as a completed handoff, even by replacing it in the save file.
{
  const r = secured('relay')
  const [mail, optics] = r.freight
  const { id } = r.job
  assert.equal(receiveCase(r, optics), false)
  tamper(r, (s) => fakeHandoff(s.freight[1]))
  assert.ok(receiveCase(r, mail))
  const { exchange } = settle(r, id)
  assert.equal(exchange.fee, 345)
  assert.equal(r.job.id, id)
  assert.equal(r.freight[0], optics)
  assert.equal(r.freight[1].form, 'dairy')
  assert.equal(r.freight[1].location, 'warehouse')
  assert.ok(settle(r, id).error)
  assert.equal(r.receipts.length, 0)
  assert.equal(reload(r).balance, exchange.balance)
}

// Repair before unloading. The patch can leave before its companion case.
{
  const r = shortFinal('machinery')
  assert.ok(breakCrate(r))
  assert.ok(acknowledgeCrash(r))
  assert.equal(r.order('line'), '')
  advance(r, 21)
  const item = brokenCase(r)
  assert.ok(item)
  assert.equal(receiveCase(r, item), false)
  repair(r)
  assert.ok(receiveCase(r, item))
  const resumed = reload(r)
  unloadDue(resumed)
  assert.equal(settle(resumed, r.job.id).receipt.bonus, 60)
}

// The final canopy and passenger arrival have their own immutable times.
// Even a long wait by the hook can't reduce the fare or pay it again.
{
  const r = secured('express')
  const { id, captured, terms } = r.job
  const fares = ticketsAtMast(r.job)
  const field = earned(r)
  assert.equal(r.balance, terms.opening + field + ticketTotal(fares))
  assert.equal(passengerCount(r.job), 0)
  assert.equal(dueCargo(r).length, 1)
  assert.equal(receiveCase(r, r.freight[0]), false)
  advance(r, 3600)
  const resumed = reload(r)
  unloadDue(resumed)
  const { exchange } = settle(resumed, id)
  assert.deepEqual(exchange.fares, fares)
  assert.equal(exchange.captured, captured)
  assert.equal(exchange.fee, 480)
  assert.equal(exchange.field.fee, field)
  assert.equal(exchange.balance, r.balance + exchange.fee - exchange.bunker)
  assert.equal(resumed.job.calls.length, 1)
  assert.equal(reload(resumed).receipts.length, 0)
}
{
  const r = secured('drums')
  assert.ok(receiveCase(r, r.freight[1]))
  const resumed = reload(r)
  unloadDue(resumed)
  const { receipt } = settle(resumed, r.job.id)
  assert.equal(receipt.calls.length, 2)
  assert.equal(receipt.calls.at(-1).fee, 740)
  assert.equal(receipt.manifest.length, 3)
  assert.equal(reload(resumed).balance, receipt.balance)
}

// A passenger-only stop has no crane gate or dummy freight fee.
{
  const r = secured('post')
  const route = publish({
    key: 'trial',
    stops: ['seeburg', 'valdora'],
    loads: [],
    passengers: [{ from: 0, to: 1, count: 6, tickets: 500 }],
  })
  Object.assign(r.job, legOrder(route, 0), { manifest: [], calls: [] })
  r.freight = []
  r.balance += ticketTotal(ticketsAtMast(r.job))
  assert.equal(receiving(r), false)
  const { receipt } = settle(r, r.job.id)
  assert.equal(receipt.fee, 0)
  assert.equal(receipt.tickets, 525)
}
console.log(
  'Verified manual handoffs, dock repairs, through loads, mixed payments and resuming between lifts.',
)
