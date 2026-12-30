import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { advance, plan, checks } from './dispatch-fixture.mjs'
import { atField, staged, restore, record, tamper } from './drop-fixture.mjs'
import { twoDown, regain, sendCase, flyToMast } from './tally-fixture.mjs'
import { requestRelease, earned, riskTicks } from '../src/passage/drop/release.js'
import { settle, recover } from '../src/passage/settlement.js'
import { commitPlacement } from '../src/passage/stowage.js'
import { cannotSave } from '../src/passage/snapshot.js'
import { tick } from '../src/passage/route.js'
import { balance } from '../src/passage/trim.js'

const field = twoDown()
const { id, manifest } = field.job
assert.equal(field.balance, 0)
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
])
  tamper(field, mutate)
const done = regain(copy)
assert.equal(earned(done), 440)
assert.equal(done.balance, 0)
done.toggleTarget()
assert.equal(done.dropTarget, null)
assert.equal(done.trim.payload, 0)
assert.deepEqual(regain(field).freight, done.freight)
const paid = flyToMast(restore(record(done)))
assert.equal(paid.phase, 'secured')
const f = paid.freight[0]
f.mass++
assert.ok(settle(paid, id).error)
f.mass--
const { receipt } = settle(paid, id)
assert.equal(receipt.fee, 440)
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
