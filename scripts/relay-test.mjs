import assert from 'node:assert/strict'
import { fuelCharge, reserveKg } from '../src/passage/accounts.js'
import { equip } from '../src/passage/airship.js'
import { pointAlong, voyagePath } from '../src/passage/airway.js'
import { acknowledgeCrash, breakCrate } from '../src/passage/breakage.js'
import { outposts } from '../src/passage/drop/outposts.js'
import { castTime, FreightRun } from '../src/passage/freight.js'
import { itineraryKinds, legOrder, publish, services } from '../src/passage/itinerary.js'
import { alongside, fromYard, masts, pin } from '../src/passage/mooring.js'
import { quotationLegs } from '../src/passage/service-account.js'
import { recover, settle } from '../src/passage/settlement.js'
import { commitPlacement } from '../src/passage/stowage.js'
import { weigh } from '../src/passage/trim.js'
import { repair } from './breakage-fixture.mjs'
import { advance, checks, plan, terrain, unloadDue } from './dispatch-fixture.mjs'
import { record, restore, tamper } from './drop-fixture.mjs'

// A return to the same mast is a new visit. The field releases a skid
// for reuse at Valdora, where twelve fresh passengers replace twelve.
const circuit = {
  key: 'trial',
  title: 'Lake round trip',
  client: 'Packet Post',
  stops: ['seeburg', 'valley', 'valdora', 'seeburg'],
  loads: [
    { ...outposts.valley.lots[0], from: 0, to: 1 },
    { from: 0, to: 2, asset: 'P03-A', fee: 100, mass: 580 },
    { from: 2, to: 3, asset: 'P01-A', fee: 210, mass: 420 },
  ],
  passengers: [
    { from: 0, to: 3, count: 4, tickets: 120 },
    { from: 0, to: 2, count: 12, tickets: 240 },
    { from: 2, to: 3, count: 12, tickets: 240 },
  ],
}
const mixed = publish(circuit)
assert.deepEqual(itineraryKinds(mixed), ['Freight', 'Airdrop', 'Passengers'])
assert.deepEqual(itineraryKinds(services.relay), ['Freight'])
const dayTrip = publish({
  ...circuit,
  stops: ['seeburg', 'valdora'],
  loads: [],
  passengers: [{ from: 0, to: 1, count: 16, tickets: 300 }],
})
assert.deepEqual(itineraryKinds(dayTrip), ['Passengers'])
assert.deepEqual(
  mixed.stops.map((s) => s.pickups),
  [2, 0, 1, 0],
)
assert.equal(mixed.stops[1].drops, 1)
assert.equal(legOrder(mixed, 0).end, 2)
assert.equal(legOrder(mixed, 2).lots[0].number, 3)
assert.equal(legOrder(mixed, 2).destination, 'seeburg')

for (const edit of [
  (p) => (p.stops[0] = 'valley'),
  (p) => (p.stops[1] = 'missing'),
  (p) => (p.stops[2] = 'ridge'),
  (p) => (p.stops[3] = 'valdora'),
  (p) => (p.stops[3] = 'ridge'),
  (p) => p.stops.push('falkenau'), // No pickup, delivery or travellers for this stop.
  (p) => (p.loads[0].to = 2),
  (p) => (p.loads[1].to = 1),
  (p) => (p.loads[1].asset = 'P01-A'),
  (p) => (p.loads[0].from = '0'),
  (p) => (p.passengers[0].to = '2'),
  (p) => (p.loads[2].from = 1),
  (p) => (p.loads[2].to = 4),
  (p) => (p.loads[2].mass = 0),
  (p) => (p.loads[2].fee = 0.5),
  (p) => (p.passengers[0].to = 1),
  (p) => (p.passengers[1].count = 13),
  (p) => (p.passengers[2].to = 0),
]) {
  const invalid = structuredClone(circuit)
  edit(invalid)
  assert.throws(() => publish(invalid), /Invalid service itinerary/)
}

function reload(run, slot) {
  const copy = restore(record(run, slot))
  for (const key of ['job', 'freight', 'trim', 'breakage', 'receipts', 'balance', 'port', 'from', 'to'])
    assert.deepEqual(copy[key], run[key], key)
  return copy
}

// Meter a short cruise sample on the correct airway. Move to short final
// and use the actual line, winch, capture and unloading interlocks.
function depart(r) {
  r.helm = r.sealed = true
  assert.ok(r.trim.safe)
  assert.equal(r.leave(checks), '')
  advance(r, castTime)
  assert.equal(r.phase, 'cruise')
  const path = voyagePath(r)
  r.ship = equip({ ...r.ship, ...pointAlong(path, path.length / 2), altitude: 3400 })
  r.rate = r.effectiveRate()
  advance(r, 9)
  assert.ok(fuelCharge(r.job.terms.fuel - r.fuel) > 0)
}
function shortFinal(r, port = r.to) {
  r.helm = true
  r.ship = equip({ ...alongside(port), ...fromYard(masts[port], -pin - 32) }, 3)
  r.rate = r.effectiveRate()
}
function capture(r) {
  shortFinal(r)
  assert.equal(r.order('line'), '')
  assert.ok(settle(r, r.job.id).error)
  advance(r, 17)
  assert.equal(r.phase, 'secured')
  return Math.round(r.job.terms.fuel - r.fuel)
}

const opts = { skySeed: 13824, utcMs: Date.UTC(1936, 5, 1, 13) }
const wrong = new FreightRun({ ...opts, from: 'falkenau' }, terrain)
assert.ok(wrong.book('relay', plan))
let r = new FreightRun({ ...opts, from: 'seeburg' }, terrain)
assert.ok(r.book('relay', plan, 'valdora'))
assert.equal(r.book('relay', plan), '')
const { id, manifest } = r.job
const [mail, optics] = manifest
const quote = quotationLegs(r.job.route, r.scenario, r.upgrades)
assert.equal(quote.length, 2)
for (const { terms } of quote) assert.ok(terms.fuel - terms.expected.kg >= reserveKg)
assert.deepEqual(r.job.terms, quote[0].terms)
assert.equal(r.to, 'falkenau')
assert.deepEqual(
  r.freight.map((f) => f.destination),
  ['falkenau', 'valdora'],
)
assert.equal(r.job.mass, 1000)
assert.equal(r.job.fee, 345)
r = reload(r)
tamper(r, (s) => (s.job.route.stops[1].port = 'valdora'))
tamper(r, (s) => s.job.route.loads[2].fee++)
tamper(r, (s) => (s.job.end = 2))
tamper(r, (s) => (s.job.manifest[1] = mail))
tamper(r, (s) => (s.freight[1] = s.freight[0]))
assert.equal(commitPlacement(plan, r, mail, 'P03', 0), '')
r = reload(r)
assert.equal(r.trim.payload, 580)
assert.equal(commitPlacement(plan, r, optics, 'S05', 0), '')
r = reload(r)
depart(r)
const firstLeg = record(r)
const aborted = restore(firstLeg)
shortFinal(aborted, 'valdora')
assert.equal(aborted.selectPort('valdora'), false)
assert.ok(aborted.order('line'))
assert.equal(aborted.to, 'falkenau')
shortFinal(aborted)
assert.equal(aborted.order('wave'), '')
assert.equal(aborted.phase, 'circuit')
assert.ok(settle(aborted, id).error)
assert.deepEqual(aborted.job.calls, [])
assert.equal(aborted.balance, 0)
assert.ok(recover(aborted))
assert.equal(aborted.receipts.length, 0)
assert.equal(reload(aborted, 'port').port, 'seeburg')

assert.ok(breakCrate(r))
assert.ok(acknowledgeCrash(r))
repair(r)
const patch = structuredClone(r.breakage)
const through = structuredClone(r.freight[1])
assert.equal(patch.id, optics)
const firstKg = capture(r)
unloadDue(r)
assert.equal(r.trim.payload, through.mass)
r.port = 'valdora'
assert.ok(settle(r, id).error)
r.port = 'falkenau'
r.freight.push({ ...through })
assert.ok(settle(r, id).error)
r.freight.pop()
r.freight.pop()
assert.ok(settle(r, id).error)
r.freight.push({ ...through })
assert.equal(r.balance, 0)
assert.deepEqual(r.job.calls, [])
const { exchange } = settle(r, id)
assert.deepEqual(exchange.manifest, [mail])
assert.equal(exchange.fee, 345)
assert.equal(exchange.kg, firstKg)
assert.equal(r.balance, 345 - fuelCharge(firstKg))
assert.equal(r.receipts.length, 0)
assert.deepEqual([r.port, r.from, r.to], ['falkenau', 'falkenau', 'valdora'])
assert.equal(r.job.id, id)
assert.equal(r.job.terms.opening, r.balance)
assert.deepEqual(r.job.terms.expected, quote[1].terms.expected)
assert.equal(r.job.mass, 930)
assert.equal(r.job.fee, 895)
assert.deepEqual(r.freight[0], through)
assert.deepEqual(r.trim, weigh([through], r.job.terms.fuel))
assert.deepEqual(r.breakage, patch)
const dairy = r.freight[1]
assert.equal(dairy.location, 'warehouse')
assert.equal(dairy.form, 'dairy')
assert.deepEqual(r.job.manifest, [optics, id + '-3'])
assert.ok(settle(r, id).error)
assert.equal(r.balance, exchange.balance)
assert.deepEqual(r.job.calls, [exchange])
r = reload(r)
tamper(r, (s) => {
  s.breakage = null
  Object.assign(s.freight[0], {
    bay: null,
    x: null,
    y: null,
    z: null,
    rotation: 0,
    location: 'warehouse',
  })
})
tamper(r, (s) => (s.job.at = 0))
tamper(r, (s) => (s.job.calls[0].manifest[0] = optics))
tamper(r, (s) => s.job.calls.push(s.job.calls[0]))
tamper(r, (s) => s.job.calls[0].balance++)
tamper(r, (s) => (s.breakage.id = dairy.id))
assert.ok(r.book('trunks', plan))
assert.match(r.leave(checks), /Secure every item/)
assert.equal(commitPlacement(plan, r, optics, 'P05', 1), '')
assert.equal(commitPlacement(plan, r, dairy.id, 'P06', 0), '')
assert.equal(r.trim.safe, false)
assert.match(r.leave(checks), /heavy/)
assert.equal(commitPlacement(plan, r, dairy.id, 'S02', 0), '')
assert.equal(r.trim.payload, 930)
assert.deepEqual(r.breakage, patch)
r = reload(r)
depart(r)
r = reload(r)
assert.equal(r.freight[0].bay, 'P05')
assert.equal(r.freight[0].rotation, 1)
assert.deepEqual(r.breakage, patch)
assert.equal(breakCrate(r), false)
const secondLeg = record(r)

const secondKg = capture(r)
unloadDue(r)
const { receipt } = settle(r, id)
assert.equal(receipt.complete, true)
assert.deepEqual(receipt.manifest, [mail, optics, dairy.id])
assert.deepEqual(
  receipt.calls.map((c) => c.fee),
  [345, 895],
)
assert.equal(receipt.fee, 1240)
assert.equal(receipt.kg, firstKg + secondKg)
assert.equal(receipt.bunker, fuelCharge(firstKg) + fuelCharge(secondKg))
assert.equal(r.balance, 1240 - receipt.bunker)
assert.equal(r.port, 'valdora')
assert.deepEqual(r.freight, [])
assert.equal(r.breakage, null)
r = reload(r, 'port')
assert.deepEqual(settle(r, id).receipt, receipt)
assert.equal(r.receipts.length, 1)
tamper(r, (s) => s.receipts[0].calls.pop())
tamper(r, (s) => (s.receipts[0].calls[1].end = 3))
tamper(r, (s) => s.receipts[0].manifest.push(mail))
tamper(r, (s) => s.receipts[0].fee++)
assert.equal(r.book('cable', plan), '')
assert.equal(reload(r).job.terms.opening, receipt.balance)

// Return to the last paid mast. No through freight earns a second fee,
// and only a second leg actually begun incurs another fuel charge.
const fresh = restore(firstLeg)
capture(fresh)
unloadDue(fresh)
settle(fresh, id)
for (const saved of [record(fresh), secondLeg]) {
  let retry = restore(saved)
  const burned = retry.port ? 0 : Math.round(retry.job.terms.fuel - retry.fuel)
  assert.ok(recover(retry))
  assert.equal(recover(retry), false)
  retry = reload(retry, 'port')
  const [partial] = retry.receipts
  assert.equal(partial.complete, false)
  assert.equal(partial.captured, null)
  assert.equal(partial.destination, 'falkenau')
  assert.deepEqual(partial.manifest, [mail])
  assert.equal(partial.fee, 345)
  assert.equal(partial.balance, partial.calls[0].balance - fuelCharge(burned))
  assert.equal(retry.balance, partial.balance)
  assert.equal(retry.book('dairy', plan), '')
  assert.deepEqual(settle(retry, id).receipt, partial)
  assert.equal(retry.job.id, 'AL-0002')
  assert.equal(reload(retry).job.terms.opening, partial.balance)
}
console.log('Verified service itineraries, through freight, repairs, relay exchange and recovery.')
