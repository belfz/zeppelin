import assert from 'node:assert/strict'
import { FreightRun } from '../src/passage/freight.js'
import { estimate } from '../src/passage/accounts.js'
import { missionWinds, offers, officeKeys, quotation } from '../src/passage/logistics.js'
import { wooden } from '../src/passage/breakage.js'
import { dock } from './fuel-fixture.mjs'
import { fuseDelay, watch, service } from '../src/passage/gyropilot.js'
import { settle } from '../src/passage/settlement.js'
import { commitPlacement } from '../src/passage/stowage.js'
import { advance, checks, plan, terrain, unloadDue } from './dispatch-fixture.mjs'
import { flyDeparture } from './departure-fixture.mjs'
import { atField, record, restore, tamper } from './drop-fixture.mjs'
import { flyToMast, sendCase } from './tally-fixture.mjs'

const forecasts = {
  optics: 'calm',
  machinery: 'crosswind',
  post: 'crosswind',
  cable: 'calm',
  dairy: 'calm',
  trunks: 'crosswind',
  valley: 'calm',
  alpine: 'crosswind',
  ridge: 'crosswind',
  survey: 'calm',
}
assert.deepEqual(Object.keys(offers), Object.keys(forecasts))
assert.deepEqual(Object.fromEntries(Object.keys(offers).map((k) => [k, missionWinds[k]])), forecasts)
for (const from of ['seeburg', 'valdora', 'falkenau']) {
  for (const [key, forecast] of Object.entries(forecasts)) {
    if (!officeKeys(from).includes(key)) continue
    const q = quotation(key, from)
    const prior = forecast === 'calm' ? 'crosswind' : 'calm'
    for (const skySeed of [1, 40078]) {
      const r = new FreightRun({ from, weather: prior, skySeed }, terrain)
      assert.ok(r.book('missing', plan))
      assert.equal(r.weather, prior)
      assert.equal(r.book(key, plan), '')
      assert.equal(r.weather, forecast)
      assert.equal(r.scenario, forecast)
      assert.equal(r.job.terms.scenario, forecast)
      assert.equal(r.job.terms.expected.parts, 0)
      assert.deepEqual(r.job.terms.expected, estimate(q, forecast))
      assert.deepEqual(r.job.site, q.site)
      assert.equal(r.freight.length, q.lots.length)
      assert.ok(r.book(key === 'optics' ? 'machinery' : 'optics', plan))
      const loaded = restore(record(r))
      assert.deepEqual(loaded.job, r.job)
      assert.equal(loaded.weather, forecast)
      assert.equal(
        fuseDelay(loaded.scenario, loaded.skySeed, loaded.serial),
        skySeed === 1 ? undefined : 3600,
      )
      tamper(r, (state) => {
        state.weather = state.scenario = prior
        state.job.terms.scenario = prior
        state.job.terms.expected = estimate(q, prior)
      })
    }
  }
}

// Each office offers different exports. Sign, reload, stow, undock,
// take the line, then compare the receipt and the next office's inventory.
for (const [from, to, keys] of [
  ['seeburg', 'valdora', ['optics', 'post']],
  ['valdora', 'falkenau', ['cable', 'machinery']],
  ['falkenau', 'seeburg', ['dairy', 'trunks']],
]) {
  assert.deepEqual(officeKeys(from), [...keys, 'valley', 'alpine', 'ridge', 'survey'])
  for (const key of keys) {
    const r = new FreightRun({ from, skySeed: 1 }, terrain)
    const q = quotation(key, from, to)
    assert.equal(r.book(key, plan, to), '')
    assert.ok(r.book(keys[0], plan))
    assert.equal(r.job.client, q.client)
    assert.equal(r.job.destination, to)
    assert.ok(r.freight.every((item) => wooden(item) === ['optics', 'machinery'].includes(key)))
    tamper(r, ({ freight }) => (freight[0].form = 'wrong'))
    const signed = restore(record(r))
    signed.job.manifest.forEach((id, i) =>
      assert.equal(commitPlacement(plan, signed, id, i ? 'S05' : 'P03', 0), ''),
    )
    signed.helm = signed.sealed = true
    assert.equal(signed.leave(checks), '')
    advance(signed, 11)
    const receipt = dock(signed)
    assert.equal(receipt.fee, q.fee)
    assert.equal(receipt.title, q.title)
    assert.equal(receipt.mass, q.mass)
    const next = restore(record(signed, 'port'))
    assert.deepEqual(next.receipts.at(-1), receipt)
    assert.ok(!officeKeys(next.port).includes(key))
  }
}

// Two independent decisions per captain, with the same odds on every route.
const counts = [0, 0, 0]
for (let seed = 0; seed < 10000; seed++) {
  for (const id of [1, 2]) {
    const delay = fuseDelay('calm', seed, id)
    assert.equal(delay, fuseDelay('crosswind', seed, id))
    if (delay === undefined) continue
    assert.ok(delay >= 45 * 60 && delay < 90 * 60)
    counts[id - 1]++
    if (id === 2 && fuseDelay('calm', seed, 1)) counts[2]++
  }
}
assert.ok(counts.slice(0, 2).every((n) => n > 2300 && n < 2700))
assert.ok(counts[2] > 500 && counts[2] < 750)
assert.equal(fuseDelay('wind', 40078, 1), undefined)
assert.equal(fuseDelay('quiet', 40078, 1), undefined)
assert.equal(fuseDelay('fuse', 1, 1), 3600)

// A delay that elapses in the field circuit waits for clear air.
const siteRun = new FreightRun({ skySeed: 40078 }, terrain)
assert.equal(siteRun.book('alpine', plan), '')
siteRun.phase = 'cruise'
siteRun.job.departed = siteRun.clock.utcMs - 3600000
const { s, t } = siteRun.job.site
Object.assign(siteRun.ship, { s, t, altitude: 1560, airspeed: 24 })
watch(siteRun)
assert.ok(siteRun.ship.gyro)
siteRun.ship.s += 9000
watch(siteRun)
assert.equal(siteRun.gyropilot.state, 'blown')

// Fly through a save before and after the incident. A repaired fault only
// reaches the actual invoice, and the fresh order takes its own forecast.
for (const skySeed of [1, 40078]) {
  const r = new FreightRun({ skySeed }, terrain)
  assert.equal(r.book('optics', plan), '')
  assert.equal(commitPlacement(plan, r, r.job.manifest[0], 'P03', 0), '')
  r.helm = r.sealed = true
  assert.equal(r.leave(checks), '')
  flyDeparture(r)
  advance(r, 125)
  assert.ok(r.ship.gyro)
  let reloaded = restore(record(r))
  for (const copy of [r, reloaded]) advance(copy, 50)
  assert.deepEqual(r.gyropilot, reloaded.gyropilot)
  assert.equal(r.ship.gyro, skySeed === 1)
  if (!r.ship.gyro) {
    tamper(r, (state) => {
      state.skySeed = 1
    })
    tamper(r, (state) => {
      state.gyropilot.failedAt = state.job.departed + 3599999
    })
    reloaded = restore(record(reloaded))
    for (const step of ['isolate', 'replace', 'restore']) {
      assert.equal(service(reloaded, step), '')
      advance(reloaded, 3)
    }
    assert.equal(reloaded.gyropilot.state, 'powered')
  }
  flyToMast(reloaded)
  unloadDue(reloaded)
  const { receipt } = settle(reloaded, r.job.id)
  assert.equal(receipt.parts, skySeed === 1 ? 0 : 18)
  assert.equal(receipt.expected.parts, 0)
  assert.equal(receipt.labour, 0)
  const next = restore(record(reloaded, 'port'))
  assert.equal(next.book('machinery', plan), '')
  assert.equal(next.weather, 'crosswind')
  assert.equal(next.gyropilot.state, 'healthy')
  assert.equal(restore(record(next)).receipts[0].parts, receipt.parts)
}
// A fault on the way home can require yard work. The original field
// payment stays final and each repair cost appears exactly once.
const paid = atField({ carrier: new FreightRun({ skySeed: 40078 }, terrain), scenario: 'calm' })
for (const i of [2, 1, 0]) {
  advance(paid, i === 2 ? 20 : 28.78)
  sendCase(paid, i)
}
assert.equal(paid.balance, 660)
assert.ok(paid.ship.gyro)
const arriving = flyToMast(restore(record(paid)))
const slip = settle(arriving, paid.job.id).receipt
assert.equal(slip.fuse, 'blown')
assert.equal(slip.fee, 660)
assert.equal(slip.paidAt, paid.delivery.paidAt)
assert.equal(slip.parts, 18)
assert.equal(slip.labour, 12)
assert.equal(restore(record(arriving, 'port')).balance, 660 - slip.bunker - slip.parts - slip.labour)

console.log(
  'Verified local exports, mast payments, forecasts, independent fuse timing, deferral and saves.',
)
