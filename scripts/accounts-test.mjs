import { flyDeparture } from './departure-fixture.mjs'
import assert from 'node:assert/strict'
import { consume, estimate, flow, fuelCharge } from '../src/passage/accounts.js'
import { settle, recover } from '../src/passage/settlement.js'
import { quotation } from '../src/passage/logistics.js'
import { balance } from '../src/passage/trim.js'
import { limits } from '../src/passage/airship.js'
import { route } from '../src/passage/route.js'
import { service } from '../src/passage/gyropilot.js'
import { advance, prepared, plan, manualApproach, unloadDue } from './dispatch-fixture.mjs'

const burn = []
for (const rate of [1, 5, 20]) {
  const r = prepared({ scenario: 'quiet' })
  flyDeparture(r)
  r.rate = rate
  r.ship.rpm = route.cruise / limits.ahead
  const kg = r.fuel,
    utc = r.clock.utcMs
  r.advance(1200 / rate, (_, voyage) => consume(r, voyage))
  assert.equal(r.clock.utcMs - utc, 1200000)
  assert.ok(Math.abs(kg - r.fuel - flow(r.ship.rpm, r.job.mass) / 3) < 1e-6)
  assert.equal(r.trim.mass, balance.tare + r.job.mass + r.fuel)
  burn.push(fuelCharge(kg - r.fuel))
}
assert.deepEqual(burn, [17, 17, 17])
assert.ok(flow(1, 420) > flow(0.7, 420))
assert.ok(flow(1, 2600) > flow(1, 420))
assert.equal(fuelCharge(24.49), 4)
assert.equal(fuelCharge(24.5), 5)
const offer = quotation('optics', 'seeburg')
assert.ok(estimate(offer, 'wind').kg > estimate(offer, 'quiet').kg)
assert.equal(estimate(offer, 'fuse').net, estimate(offer, 'wind').net - 18)
for (const [scenario, repair, count, delay] of [
  ['quiet', 0, 1, 0],
  ['wind', 0, 1, 0],
  ['fuse', 3, 2, 0],
  ['fuse', 0, 2, 0],
  ['fuse', 2, 2, 0],
  ['quiet', 0, 2, 600],
]) {
  const r = prepared({ scenario, job: count === 1 ? 'optics' : 'machinery' })
  flyDeparture(r)
  const id = r.job.id
  let fixed = false,
    waited = false
  for (let i = 0; i < 12000 && r.phase !== 'secured'; i++) {
    if (r.phase === 'cruise' && !r.ship.gyro && repair && !fixed) {
      fixed = true
      r.helm = false
      for (const action of ['isolate', 'replace', 'restore'].slice(0, repair)) {
        assert.equal(service(r, action), '')
        advance(r, 2.1)
      }
      r.helm = true
    }
    if (!waited && delay && r.realSeconds > 200) {
      waited = true
      assert.equal(r.order('stop'), '')
      advance(r, delay)
      assert.equal(r.order('cruise'), '')
    }
    advance(r, 0.1, r.phase === 'cruise' ? manualApproach(r) : {})
  }
  assert.equal(r.phase, 'secured')
  const kg = Math.round(balance.fuel - r.fuel)
  if (delay) {
    assert.ok(kg > r.job.terms.expected.kg + 40)
    r.freight.splice(0, 1)
  }
  const terms = r.job.terms
  unloadDue(r)
  const { receipt: d } = settle(r, id)
  assert.equal(d.opening, terms.opening)
  assert.equal(d.kg, kg)
  assert.equal(d.bunker, Math.round(kg * 0.18))
  assert.equal(d.parts, scenario === 'fuse' ? 18 : 0)
  assert.equal(d.labour, scenario === 'fuse' && repair !== 3 ? 12 : 0)
  assert.equal(d.fee, delay ? 420 : count === 1 ? 480 : 840)
  assert.equal(d.bonus, !delay && count === 2 ? 60 : 0)
  assert.equal(d.mass, delay ? 1200 : count === 1 ? 420 : 2600)
  assert.equal(d.net, d.fee + d.bonus - d.bunker - d.parts - d.labour)
  assert.equal(r.balance, d.opening + d.net)
  assert.equal(r.fuel, balance.fuel)
  assert.equal(r.gyropilot.spares, 1)
  assert.equal(r.gyropilot.state, 'healthy')
  assert.equal(r.trim.mass, balance.tare + balance.fuel)
  for (let n = 0; n < 3; n++) assert.equal(settle(r, id).receipt, d)
  assert.equal(r.balance, d.balance)
  assert.equal(r.receipts.length, 1)
  console.log(
    scenario,
    d.fuse,
    d.manifest.length,
    'of',
    count,
    d.kg + ' kg',
    d.net + ' ℳ',
    delay ? 'delayed, partial' : '',
  )
}

// Exhaustion, including a stopped ship at idle. There is no negative
// tank, no repeated transfer to the captain and no cost on a cancelled job.
const r = prepared({ from: 'valdora', scenario: 'wind' })
flyDeparture(r)
r.balance = 0
r.fuel = 0.01
r.gyropilot.spares = 0
advance(r, 60)
assert.equal(r.phase, 'stranded')
assert.equal(r.fuel, 0)
assert.ok(r.paused)
for (let i = 1; i <= 5; i++) {
  const id = r.job.id
  assert.ok(recover(r))
  assert.ok(!recover(r))
  assert.ok(settle(r, id).error)
  assert.equal(r.port, 'valdora')
  assert.equal(r.paused, false)
  assert.equal(r.balance, 0)
  assert.equal(r.receipts.length, 0)
  r.fuel = r.gyropilot.spares = 0
  assert.equal(r.book('optics', plan), '')
  assert.equal(r.gyropilot.spares, 1)
  assert.equal(r.fuel, balance.fuel)
  assert.equal(r.job.id, 'AL-000' + (i + 1))
  assert.equal(r.job.terms.opening, 0)
}
const debt = prepared({ scenario: 'quiet' })
flyDeparture(debt)
for (let i = 0; i < 1800 && debt.phase !== 'secured'; i++)
  advance(debt, 0.5, debt.phase === 'cruise' ? manualApproach(debt) : {})
assert.equal(debt.phase, 'secured')
debt.fuel = 1
unloadDue(debt)
const slip = settle(debt, debt.job.id).receipt
assert.equal(slip.relief, -slip.net)
assert.ok(slip.relief > 0)
assert.equal(debt.balance, 0)
assert.equal(debt.book('optics', plan), '')
assert.equal(debt.fuel, balance.fuel)
console.log(
  'Verified equivalent 1×/5×/20× fuel, write-off, free retry, funded return and duplicate protection.',
)
