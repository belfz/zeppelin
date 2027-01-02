import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { itineraryKinds, nextStop } from '../src/passage/itinerary.js'
import { passengerCount, passengerGroups } from '../src/passage/passengers.js'
import { scheduleForecast } from '../src/passage/forecast.js'
import { fitEquipment } from '../src/passage/fitting.js'
import { recover, settle } from '../src/passage/settlement.js'
import { fuelCharge } from '../src/passage/accounts.js'
import { advance, plan, unloadDue } from './dispatch-fixture.mjs'
import { record, restore, tamper } from './drop-fixture.mjs'

// Real short finals keep the normal test suite quick. Recreate both
// flights from the quay with node scripts/express-trial.mjs express --bookmarks.
const at = (name, stage) =>
  restore(readFileSync('docs/express/saves/' + name + '/' + stage + '.json', 'utf8'))
function arrive(r) {
  const id = r.job.id
  assert.equal(r.order('line'), '')
  advance(r, 18)
  assert.equal(r.phase, 'secured')
  assert.equal(passengerCount(r.job), 0)
  unloadDue(r)
  return settle(r, id)
}

const initial = at('express', 'loaded')
const route = initial.job.route
assert.deepEqual(itineraryKinds(route), ['Freight', 'Airdrop', 'Passengers'])
assert.deepEqual(
  route.stops.map((s) => s.port || s.site.name),
  ['seeburg', 'Auenhof', 'valdora', 'falkenau'],
)
assert.deepEqual(
  initial.freight.map((f) => f.bay),
  ['P03', 'S05', 'P05'],
)
assert.equal(passengerCount(initial.job), 8)
assert.equal(passengerGroups(initial.job)[0].departed, undefined)
for (const stage of ['parked', 'one-down']) {
  const r = at('express', stage)
  assert.equal(nextStop(r.job, r.delivery), 1)
  assert.equal(r.balance, 0)
  assert.equal(passengerCount(r.job), 8)
  assert.deepEqual(r.freight[2], initial.freight[2])
}
const detour = at('late', 'brunnsee')
assert.match(
  scheduleForecast(detour, route.stops, 2, passengerGroups(detour.job)[0]).text,
  /resumes on course/,
)

for (const [run, field, adjustment, minutes, expected] of [
  ['express', 480, 34, 170, 2175],
  ['late', 220, -7, 226, 1828],
]) {
  const dropped = at(run, 'dropped')
  assert.equal(nextStop(dropped.job, dropped.delivery), 2)
  assert.equal(dropped.balance, field)
  assert.deepEqual(dropped.freight[2], initial.freight[2])
  const sailing = at(run, 'schedule')
  const [party] = passengerGroups(sailing.job)
  assert.equal(party.departed, dropped.job.departed)
  assert.equal(party.count, 8)
  assert.equal(party.minutes, 190)
  assert.equal(sailing.balance, field)
  const forecast = scheduleForecast(sailing, route.stops, 2, party)
  assert.ok(Math.abs(forecast.margin - (party.minutes - minutes)) < 3)
  assert.equal(forecast.reduction, run === 'late' ? 1 : 0)

  const arrival = at(run, 'line')
  const { exchange } = arrive(arrival)
  assert.equal(exchange.fares[0].adjustment, adjustment)
  assert.equal(exchange.fares[0].minutes, minutes)
  assert.equal(exchange.fee, 480)
  assert.equal(exchange.balance, field + 480 + 680 + adjustment - exchange.bunker)
  assert.equal(arrival.balance, exchange.balance)
  assert.equal(arrival.to, 'falkenau')
  assert.deepEqual(
    arrival.freight.map((item) => item.form),
    ['cable', 'cable'],
  )
  assert.equal(fitEquipment(arrival, 'trim'), '')
  assert.equal(arrival.balance, exchange.balance - 280)
  tamper(arrival, (s) => s.job.calls[0].fares[0].net++)
  tamper(arrival, (s) => s.job.calls[0].field.fee++)
  tamper(arrival, (s) => s.job.calls[0].manifest.push(initial.freight[0].id))

  const final = at(run, 'last-line')
  assert.equal(final.balance, exchange.balance)
  assert.equal(passengerCount(final.job), 0)
  const { receipt } = arrive(final)
  assert.equal(receipt.airdrop, field)
  assert.equal(receipt.tickets, 680 + adjustment)
  assert.equal(receipt.fee, 1220)
  assert.equal(receipt.balance, expected)
  assert.equal(final.balance, expected)
  assert.equal(fitEquipment(final, 'trim'), '')
  const again = restore(record(final, 'port'))
  assert.equal(again.book('dairy', plan), '')
  assert.equal(again.job.terms.opening, expected - 280)
  assert.equal(restore(record(again)).balance, expected - 280)

  // A return immediately after the field pays only the successful drops
  // and bills the actual burn. At Valdora no new fuel has been used.
  const costs = fuelCharge(Math.round(dropped.job.terms.fuel - dropped.fuel))
  assert.ok(recover(dropped))
  assert.equal(restore(record(dropped, 'port')).balance, field - costs)
  assert.ok(recover(arrival))
  const released = restore(record(arrival, 'port'))
  assert.equal(released.balance, exchange.balance - 280)
  assert.equal(released.receipts.at(-1).equipment, 280)
  assert.equal(released.upgrades.trim.port, 'valdora')
}
for (const stage of ['exchange', 'pickup']) {
  const r = at('express', stage)
  assert.equal(r.balance, 1534)
  assert.equal(r.freight.filter((f) => f.bay).length, stage === 'exchange' ? 0 : 1)
  assert.equal(passengerCount(r.job), 0)
  assert.equal(nextStop(r.job, r.delivery), 3)
}
console.log(
  'Verified Alpine Express bookmarks, both arrivals, fares, recovery, market and local return.',
)
