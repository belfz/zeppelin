import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { advance, plan, checks } from './dispatch-fixture.mjs'
import { atField, staged, restore, record, tamper } from './drop-fixture.mjs'
import { twoDown, realign, regain, sendCase, flyToMast } from './tally-fixture.mjs'
import { requestRelease, earned, riskTicks } from '../src/passage/drop/release.js'
import { portChoices } from '../src/passage/drop/return.js'
import { chartPage } from '../src/passage/book.js'
import { payDrops } from '../src/passage/drop/tally.js'
import { mast, masts, alongside } from '../src/passage/mooring.js'
import { settle, recover } from '../src/passage/settlement.js'
import { commitPlacement } from '../src/passage/stowage.js'
import { cannotSave } from '../src/passage/snapshot.js'
import { ports, tick } from '../src/passage/route.js'
import { balance } from '../src/passage/trim.js'

const field = twoDown()
const { id, manifest } = field.job
assert.equal(field.balance, 0)
assert.equal(payDrops(field), false)
assert.equal(field.delivery.paidAt, undefined)
assert.equal(earned(field), 180)
assert.equal(field.trim.payload, 400)
assert.equal(field.delivery.direct, false)
assert.ok(settle(field, id).error)
const copy = restore(record(field))
assert.deepEqual(copy.freight, field.freight)
assert.deepEqual(copy.station, field.station)
assert.equal(copy.fuel, field.fuel)
copy.toggleTarget()
assert.equal(copy.fix.destination.id, 'valdora')
copy.toggleTarget()
assert.equal(copy.dropTarget.name, 'Auenhof')
for (const mutate of [
  (s) => s.freight[0].mass++,
  (s) => s.freight[1].rig.mass++,
  (s) => (s.freight[1].id = s.freight[0].id),
  (s) => (s.freight[1].drop.failure = null),
  (s) => (s.freight[1].drop.failure.step = s.freight[1].drop.end + 1),
  (s) => (s.freight[1].drop.weatherTick = s.freight[0].drop.weatherTick),
  (s) => (s.freight[1].drop.separatedAt = s.freight[0].drop.separatedAt),
  (s) => (s.freight[0].location = 'secured'),
  (s) => s.job.lots[2].fee++,
  (s) => (s.balance += 180),
  (s) => (s.delivery.paidAt = s.clock.utcMs),
])
  tamper(field, mutate)
// The last trigger, skipping the film, and a paused penultimate tick
// cannot pay early. Only the authoritative inflation result moves cash.
const edge = realign(restore(record(field)))
staged(edge, 2)
assert.equal(requestRelease(edge), '')
advance(edge, riskTicks * tick)
assert.equal(edge.balance, 0)
assert.equal(edge.freight[2].location, 'falling')
edge.pause(true)
advance(edge, 10)
assert.equal(edge.balance, 0)
edge.pause(false)
advance(edge, tick)
assert.equal(edge.balance, 440)
assert.equal(edge.delivery.paidAt, edge.clock.utcMs)
assert.equal(payDrops(edge), false)
assert.equal(edge.balance, 440)

// A missed last case must still release the fees for earlier successes.
const lastLost = realign(restore(record(field)))
lastLost.ship.altitude = lastLost.ship.setAltitude = lastLost.job.site.high - 0.1
assert.equal(sendCase(lastLost, 2).drop.failure.limit, 'high')
assert.equal(lastLost.delivery.paidAt, lastLost.clock.utcMs)
assert.equal(restore(record(lastLost)).balance, 180)

const done = regain(copy)
assert.equal(earned(done), 440)
assert.equal(done.balance, 440)
assert.equal(done.delivery.paidAt, done.clock.utcMs)
done.toggleTarget()
assert.equal(done.dropTarget, null)
assert.equal(done.trim.payload, 0)
assert.deepEqual(regain(field).freight, done.freight)
assert.equal(payDrops(done), false)
assert.ok(settle(done, id).error)
assert.equal(done.balance, 440)
for (const mutate of [
  (s) => (s.balance += 440),
  (s) => (s.delivery.paidAt -= 50),
  (s) => delete s.delivery.paidAt,
  (s) => (s.job.terms.opening += 440),
  (s) => (s.to = 'unknown'),
  (s) => (s.delivery.direct = false),
])
  tamper(done, mutate)

// A crew already flying home in the previous version gets the credit
// on import, once. Restoring a saved payment must preserve its instant.
const oldFlight = JSON.parse(record(done))
delete oldFlight.state.delivery.paidAt
oldFlight.state.balance = 0
const migrated = restore(JSON.stringify(oldFlight))
assert.equal(migrated.balance, 440)
assert.equal(restore(record(migrated)).delivery.paidAt, done.delivery.paidAt)
assert.equal(restore(record(migrated)).balance, 440)

const paid = flyToMast(restore(record(done)))
assert.equal(paid.phase, 'secured')
const f = paid.freight[0]
f.mass++
assert.ok(settle(paid, id).error)
f.mass--
const { receipt } = settle(paid, id)
assert.equal(receipt.fee, 440)
assert.equal(receipt.paidAt, done.delivery.paidAt)
assert.equal(receipt.mass, 1000)
assert.deepEqual(receipt.manifest, [manifest[0], manifest[2]])
assert.equal(receipt.cases[1].failure.limit, 'radius')
assert.deepEqual(
  receipt.cases.map((c) => [c.quoted, c.state, c.earned]),
  [
    [180, 'delivered', 180],
    [220, 'lost', 0],
    [260, 'delivered', 260],
  ],
)
assert.equal(receipt.balance, 440 - receipt.bunker)
assert.equal(paid.balance, receipt.balance)
assert.equal(paid.freight.length, 0)
assert.equal(paid.delivery, null)
for (const mutate of [
  (d) => d.cases[0].earned++,
  (d) => (d.cases[1].id = d.cases[0].id),
  (d) => (d.cases[1].failure.limit = 'fuel'),
  (d) => (d.cases[2].state = 'returned'),
  (d) => d.cases.pop(),
  (d) => d.manifest.push(d.manifest[0]),
  (d) => d.mass++,
  (d) => (d.fee += 220),
  (d) => (d.paidAt = d.utc + 1),
  (d) => (d.destination = 'missing'),
])
  tamper(paid, (s) => mutate(s.receipts[0]))
tamper(paid, (s) => s.receipts.push(s.receipts[0]))
const back = restore(record(paid))
assert.deepEqual(settle(back, id).receipt, receipt)
assert.equal(back.book('optics', plan), '')
assert.deepEqual(settle(back, id).receipt, receipt)
assert.equal(back.receipts.length, 1)
assert.equal(back.balance, receipt.balance)
assert.equal(back.job.id, 'AL-0002')
assert.equal(back.job.terms.opening, receipt.balance)
assert.equal(commitPlacement(plan, back, back.job.manifest[0], 'P03', 0), '')
back.sealed = back.helm = true
assert.equal(back.leave(checks), '')
advance(back, 11)
assert.equal(restore(record(back)).balance, receipt.balance)

// Fully paid, wholly lost, one remaining, and no attempt. The first
// return contract must be available even when there was no income.
for (const [count, level, fee] of [
  [3, 1550, 660],
  [3, 1599, 0],
  [2, 1550, 480],
  [0, 1550, 0],
]) {
  const r = atField({ level })
  for (const i of [2, 1, 0].slice(0, count)) {
    advance(r, i === 2 ? 20 : 28.78)
    sendCase(r, i)
  }
  assert.equal(r.balance, count === 3 ? fee : 0)
  assert.equal(r.delivery.paidAt != null, count === 3)
  const trip = flyToMast(restore(record(r)))
  const { receipt: d } = settle(trip, trip.job.id)
  assert.equal(d.fee, fee)
  assert.equal(d.complete, fee === 660)
  assert.equal(d.cases.filter((c) => c.state === 'returned').length, 3 - count)
  assert.equal(d.cases.filter((c) => c.failure?.limit === 'high').length, level === 1599 ? 3 : 0)
  assert.equal(d.balance, Math.max(0, fee - d.bunker))
  assert.equal(d.relief, fee ? 0 : d.bunker)
  assert.equal(restore(record(trip)).book('optics', plan), '')
}
// A return route never rewrites the fee schedule or the seals. Test
// a real approach to the dispatching airport, followed by mast freight.
const home = restore(record(done))
assert.equal(home.selectPort('missing'), false)
assert.ok(home.selectPort(home.from))
assert.equal(home.job.destination, 'valdora')
assert.equal(home.fix.destination.id, 'seeburg')
assert.equal(home.balance, 440)
const returning = restore(record(home))
flyToMast(returning)
assert.equal(returning.selectPort('valdora'), false)
const local = settle(returning, id).receipt
assert.equal(local.destination, local.origin)
assert.equal(local.fee, 440)
assert.ok(local.bunker < receipt.bunker)
assert.equal(local.balance, 440 - local.bunker)
const next = restore(record(returning, 'port'))
assert.equal(next.book('optics', plan), '')
assert.equal(next.job.origin, 'seeburg')
assert.equal(next.job.destination, 'valdora')
assert.equal(next.selectPort('seeburg'), false)
tamper(next, (s) => (s.to = 'seeburg'))

// Early returns can change airports too. The crew may turn back to
// finish a case until a mast has the line.
const early = twoDown()
assert.ok(early.selectPort('seeburg'))
early.toggleTarget()
assert.equal(restore(record(early)).dropTarget.name, 'Auenhof')
early.toggleTarget()
const shortened = settle(flyToMast(early), id).receipt
assert.equal(shortened.fee, 180)
assert.equal(shortened.paidAt, undefined)
assert.equal(shortened.destination, 'seeburg')
assert.equal(restore(record(early)).balance, shortened.balance)

// Recovery closes the fuel bill without taking back a completed job.
const rescued = restore(record(done))
assert.ok(recover(rescued))
const afterRescue = restore(record(rescued, 'port'))
assert.equal(afterRescue.receipts[0].captured, null)
assert.equal(afterRescue.balance, 440 - afterRescue.receipts[0].bunker)
assert.equal(settle(afterRescue, id).receipt.paidAt, done.delivery.paidAt)
assert.equal(afterRescue.receipts.length, 1)

// Add an isolated third chart entry off the centreline. Use real line
// capture and haul physics, including a visual approach without replanning.
ports.test = { ...ports.valdora, id: 'test', name: 'Test field', s: 295000, t: 1700, elevation: 1600 }
masts.test = mast('test')
try {
  const turn = restore(record(done))
  assert.ok(turn.selectPort('test'))
  const extra = restore(record(turn))
  assert.equal(extra.fix.destination.id, 'test')
  for (const choices of [chartPage(extra), portChoices(extra, 'load')]) {
    assert.equal(choices.match(/data-port=/g).length, Object.keys(ports).length)
    assert.match(choices, /data-port="test" aria-pressed="true"/)
    assert.match(choices, /Test field/)
  }
  assert.ok(extra.selectPort('seeburg'))
  const berth = alongside('test')
  Object.assign(extra.ship, berth, { s: berth.s - 32, airspeed: 3, turn: 0, climb: 0, pitchRate: 0 })
  extra.helm = true
  extra.setCompression(1)
  assert.equal(extra.order('line'), '')
  assert.equal(extra.to, 'test')
  advance(extra, 20)
  assert.equal(extra.port, 'test')
  assert.equal(settle(extra, id).receipt.fee, 440)
  assert.equal(restore(record(extra, 'port')).from, 'test')
} finally {
  delete masts.test
  delete ports.test
}

const interrupted = atField()
const item = staged(interrupted)
advance(interrupted, 3.2)
assert.match(cannotSave(interrupted), /lift/)
assert.equal(requestRelease(interrupted), '')
interrupted.pause(true)
advance(interrupted, 7)
assert.throws(() => record(interrupted), /lift/)
assert.equal(item.location, 'hook')
interrupted.pause(false)
advance(interrupted, tick)
assert.equal(item.location, 'falling')
assert.match(cannotSave(interrupted), /canopy/)
advance(interrupted, (riskTicks - 1) * tick)
assert.equal(earned(interrupted), 0)
interrupted.pause(true)
advance(interrupted, 2)
assert.equal(earned(interrupted), 0)
interrupted.pause(false)
advance(interrupted, tick)
assert.equal(earned(interrupted), 180)
assert.match(cannotSave(interrupted), /Leave/)
assert.ok(recover(interrupted))
assert.equal(interrupted.balance, 0)
assert.equal(interrupted.fuel, balance.fuel)
assert.equal(interrupted.receipts.length, 0)
assert.equal(restore(record(interrupted)).job, null)
const old = restore(readFileSync('docs/passage/bookmarks/03-final.json', 'utf8'))
assert.equal(old.delivery, null)
assert.equal(restore(record(old)).job.id, old.job.id)
console.log(
  'Verified exact 180 + 0 + 260 ℳ, live gust and re-approach, saves, repeated claims, all/none/early outcomes, relief, legacy freight and a new order.',
)
