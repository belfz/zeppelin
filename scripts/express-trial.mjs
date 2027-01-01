import assert from 'node:assert/strict'
import { mkdirSync, writeFileSync } from 'node:fs'
import { missionTime } from '../src/voyage-clock.js'
import { fuelCharge, reserveKg } from '../src/passage/accounts.js'
import { scheduleForecast } from '../src/passage/forecast.js'
import { nextStop } from '../src/passage/itinerary.js'
import { officeKeys } from '../src/passage/logistics.js'
import { passengerGroups } from '../src/passage/passengers.js'
import { route as navigation } from '../src/passage/route.js'
import { journeyMinutes, passengerFare } from '../src/passage/timetable.js'
import { plan } from './dispatch-fixture.mjs'
import { restore } from './drop-fixture.mjs'
import { flyService } from './express-pilot.mjs'

function fieldAccount(start, first, paid, inbound, receipt) {
  assert.equal(first.balance, start.balance)
  assert.equal(first.delivery.paidAt, undefined)
  assert.ok(first.dropTarget)
  assert.deepEqual(first.freight[0], paid.freight[0])
  assert.ok(paid.delivery.paidAt != null)
  assert.equal(paid.dropTarget, null)
  assert.deepEqual(inbound.freight, paid.freight)
  assert.equal(inbound.delivery.paidAt, paid.delivery.paidAt)
  assert.equal(inbound.balance, paid.balance)
  const cases = []
  for (const [i, item] of paid.freight.entries()) {
    const lot = start.job.lots[i]
    if (!lot.rig) {
      assert.deepEqual(item, start.freight[i])
      continue
    }
    const { failure, start: separated } = item.drop
    cases.push({
      id: start.job.manifest[i],
      quoted: lot.fee,
      state: failure ? 'lost' : 'delivered',
      earned: failure ? 0 : lot.fee,
      failure: failure
        ? { limit: failure.limit, margin: failure.margin, ticks: failure.step - separated }
        : null,
    })
  }
  const fee = cases.reduce((sum, item) => sum + item.earned, 0)
  const paidAt = paid.delivery.paidAt
  assert.equal(paid.balance, start.balance + fee)
  if (start.job.route) {
    assert.equal(paid.to, start.job.destination)
    assert.equal(receipt.airdrop, fee)
    assert.deepEqual(receipt.calls[0].field, { paidAt, cases, fee })
  } else {
    assert.equal(receipt.fee, fee)
    assert.equal(receipt.paidAt, paidAt)
    assert.deepEqual(receipt.cases, cases)
  }
  return fee
}

function ticketsDue(route, landings, at, options) {
  const { stops, passengers } = route
  const [party] = passengers
  const { from, to, count, minutes: bookedMinutes } = party
  assert.equal(bookedMinutes, journeyMinutes(stops, from, to))
  const { departed } = landings.find((leg) => leg.at === from)
  const { captured } = landings.find((leg) => leg.end === to)
  const group = { ...party, departed }
  const fare = { from, to, count, bookedMinutes, departed, ...passengerFare(group, captured) }
  const forecast = (run) => {
    const aboard = passengerGroups(run.job)
    assert.deepEqual(aboard, [group])
    return scheduleForecast(run, stops, nextStop(run.job, run.delivery), aboard[0])
  }
  const leg = at('schedule')
  assert.equal(leg.phase, 'cruise')
  assert.ok(Math.abs(leg.ship.airspeed - navigation.cruise) < 0.1)
  const prediction = forecast(leg)
  assert.equal(count, 8)
  assert.equal(prediction.next, to)
  assert.ok(Math.abs(prediction.margin - (bookedMinutes - fare.minutes)) < 6)
  if (route.key === 'lakes') {
    assert.equal(group.tickets, 760)
    const exchange = at('exchange')
    assert.equal(exchange.port, 'seeburg')
    assert.equal(leg.from, 'seeburg')
    assert.equal(leg.to, 'valdora')
    assert.deepEqual(passengerGroups(exchange.job), [group])
    assert.ok(leg.job.departed > departed)
    if (options.layover) {
      const delay = at('delay')
      assert.equal(missionTime(delay.clock) - missionTime(exchange.clock), options.layover * 60_000)
      assert.equal(delay.balance, exchange.balance)
      assert.ok(Math.abs(forecast(exchange).margin - forecast(delay).margin - options.layover) <= 1)
    }
  } else if (route.key === 'express') {
    assert.equal(group.tickets, 680)
    if (options.detour) {
      const turn = at('brunnsee')
      assert.ok(turn.ship.t > 48_000)
      assert.equal(forecast(turn).margin, undefined)
      assert.equal(prediction.reduction, 1)
      assert.equal(fare.adjustment, -7)
    } else assert.equal(fare.adjustment, 34)
  }
  if (options.detour || options.layover) assert.ok(prediction.reduction > 0 && fare.adjustment < 0)
  else assert.ok(prediction.margin > 0 && fare.adjustment > 0)
  return { prediction: prediction.text, fare }
}

// Verify the physical work independently of the final receipt. Cases and
// instruments share a hold until the drop. The second load only exists
// after the sealed instruments and the passengers have reached Valdora.
function checkExpress(at, receipt, options) {
  const start = at('loaded')
  const instruments = start.freight[2]
  assert.equal(instruments.form, 'instruments')
  assert.equal(instruments.mass, 420)
  assert.equal(instruments.location, 'secured')
  assert.equal(instruments.destination, 'valdora')
  assert.equal(start.trim.payload, 1300)
  for (const label of ['loaded', 'outbound', 'parked', 'one-down', 'dropped', 'schedule', 'line']) {
    const r = at(label)
    assert.equal(r.job.id, start.job.id)
    assert.equal(passengerGroups(r.job)[0].count, 8)
    assert.deepEqual(r.freight[2], instruments)
  }
  assert.equal(at('one-down').trim.payload, 820)
  assert.equal(at('dropped').trim.payload, 420)
  const [valley, summit] = receipt.calls
  assert.equal(valley.field.fee, options.miss ? 220 : 480)
  assert.equal(valley.field.cases[1].failure?.limit, options.miss ? 'high' : undefined)
  assert.deepEqual(valley.manifest, [instruments.id])
  assert.equal(valley.fee, 480)
  for (const [label, lifted] of [
    ['exchange', 0],
    ['pickup', 1],
    ['onward', 2],
    ['last-line', 2],
  ]) {
    const r = at(label)
    assert.equal(r.job.id, start.job.id)
    assert.equal(r.from, 'valdora')
    assert.equal(r.to, 'falkenau')
    assert.equal(r.delivery, null)
    assert.deepEqual(passengerGroups(r.job), [])
    assert.equal(r.trim.payload, 810 * lifted)
    assert.equal(r.freight.length, 2)
    for (const [i, drum] of r.freight.entries()) {
      assert.equal(drum.form, 'cable')
      assert.equal(drum.mass, 810)
      assert.equal(drum.destination, 'falkenau')
      assert.equal(drum.id, summit.manifest[i])
      assert.equal(drum.location, i < lifted ? 'secured' : 'warehouse')
    }
  }
  assert.equal(summit.fee, 740)
  assert.ok(summit.net > 0)
}

// Reconcile independently from the cargo on the departure slips, actual
// canopy outcomes, metered fuel and the two mast timestamps.
function check({ run, landings, saves }, options) {
  const at = (name) => restore(saves[name])
  const start = at('loaded')
  const [receipt] = run.receipts
  const route = start.job.route
  if (route?.key === 'express') checkExpress(at, receipt, options)
  const passage = route?.passengers.length ? ticketsDue(route, landings, at, options) : null
  const drops = saves.dropped
    ? fieldAccount(start, at('one-down'), at('dropped'), at('line'), receipt)
    : 0
  let cash = start.balance + drops
  const calls = landings.map(({ port, fuel, passes, atCapture, aboard }, index) => {
    const { job, fuel: fill } = index ? at('onward') : start
    const received = job.lots.filter((lot) => !lot.rig && lot.to === job.end)
    const freight = route
      ? received.reduce((n, lot) => n + lot.fee, 0)
      : job.site
        ? 0
        : job.fee + job.bonus
    const due = passage && passage.fare.to === job.end
    const tickets = due ? passage.fare.net : 0
    // People disembark and pay on capture. The yard has yet to unload
    // anything or charge for the fuel used on this leg.
    assert.equal(at(index ? 'last-line' : 'line').balance, cash)
    assert.equal(atCapture, cash + tickets)
    assert.equal(aboard, passage && job.end < passage.fare.to ? passage.fare.count : 0)
    assert.ok(fuel > reserveKg && fuel < fill)
    const charge = fuelCharge(fill - fuel)
    cash += freight + tickets - charge
    const actual = index === landings.length - 1 ? run : at('exchange')
    assert.equal(actual.port, port)
    assert.equal(actual.balance, cash)
    if (route) {
      const call = receipt.calls[index]
      const expected = received.map((lot) => job.manifest[job.lots.indexOf(lot)])
      assert.deepEqual(call.manifest, expected)
      assert.deepEqual(call.fares, due ? [passage.fare] : undefined)
      assert.equal(call.fee, freight)
      assert.equal(call.kg, Math.round(fill - fuel))
      assert.equal(call.bunker, charge)
      assert.equal(call.balance, cash)
    }
    return { port, passes, freight, tickets, fuel: charge, cash }
  })
  if (route) {
    assert.equal(receipt.complete, true)
    assert.equal(receipt.calls.length, calls.length)
    assert.equal(
      receipt.fee,
      calls.reduce((n, call) => n + call.freight, 0),
    )
    if (passage) assert.equal(receipt.tickets, passage.fare.net)
  }
  assert.equal(
    receipt.bunker,
    calls.reduce((n, call) => n + call.fuel, 0),
  )
  assert.equal(receipt.net, cash - start.balance)
  assert.equal(receipt.balance, cash)
  const again = at('receipt')
  const local = officeKeys(again.port)[0]
  assert.equal(again.book(local, plan), '')
  assert.equal(again.job.origin, receipt.destination)
  assert.equal(again.job.terms.opening, cash)
  assert.notEqual(again.job.id, start.job.id)
  return { drops, ...passage, calls, local }
}

// Run a single named service with e.g. node scripts/express-trial.mjs relay.
// Each replay resumes the actual exports, including after the last canopy
// and partway through picking up cable drums, before comparing every stop.
function trial(key, name, options = {}) {
  const { landings, saves } = flyService(key, options)
  const replay = flyService(key, { ...options, reload: true })
  assert.deepEqual(replay.landings, landings)
  for (const [label, raw] of Object.entries(saves))
    assert.deepEqual(JSON.parse(replay.saves[label]), JSON.parse(raw))
  const report = check(replay, options)
  const dir = 'artifacts/lounge/express-trial/' + name
  mkdirSync(dir, { recursive: true })
  for (const [label, raw] of Object.entries(saves)) writeFileSync(dir + '/' + label + '.json', raw)
  if (key === 'express' && process.argv.includes('--bookmarks')) {
    const keep =
      name === 'express'
        ? [
            'loaded',
            'parked',
            'one-down',
            'dropped',
            'schedule',
            'line',
            'exchange',
            'pickup',
            'last-line',
          ]
        : ['dropped', 'brunnsee', 'schedule', 'line', 'last-line']
    mkdirSync('docs/express/saves/' + name, { recursive: true })
    for (const label of keep) {
      assert.ok(saves[label])
      writeFileSync('docs/express/saves/' + name + '/' + label + '.json', saves[label] + '\n')
    }
  }
  writeFileSync(dir + '/summary.json', JSON.stringify({ ...report, landings }, null, 2) + '\n')
  console.log(name, report)
}

const names = process.argv.slice(2).filter((arg) => arg !== '--bookmarks')
for (const key of names.length ? names : ['post', 'valley', 'relay', 'courier', 'lakes', 'express']) {
  trial(key, key, { retry: key === 'relay' })
  if (key === 'courier') {
    trial(key, 'partial', { miss: true })
    trial(key, 'lost', { miss: 'all' })
  }
  if (key === 'lakes') trial(key, 'layover', { layover: 75 })
  if (key === 'express') trial(key, 'late', { calendar: true, miss: true, detour: true })
}
