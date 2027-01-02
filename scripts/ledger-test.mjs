import { flyDeparture } from './departure-fixture.mjs'
// Endurance check. Keep one account, the same ship and a continuous UTC
// through repeated crossings. All steering goes through the normal axes.
import assert from 'node:assert/strict'
import {
  advance,
  checks,
  elevation,
  legacyBooking,
  manualApproach,
  nav,
  plan,
  unloadDue,
} from './dispatch-fixture.mjs'
import { Circuits } from '../src/circuits.js'
import { FreightRun } from '../src/passage/freight.js'
import { changePassage, service } from '../src/passage/gyropilot.js'
import { settle, recover } from '../src/passage/settlement.js'
import { encode, decode } from '../src/passage/snapshot.js'
import { commitPlacement } from '../src/passage/stowage.js'
import { fit, advice } from '../src/passage/trim-assist.js'

const lights = new Circuits(nav.electrical)
const cabin = {
  doors: nav.doors.map(({ number }) => ({ number, phase: 0, goal: 0 })),
  lights: lights.toJSON(),
  rows: lights.litRows,
  delay: lights.rowDelay,
  walk: null,
}
let run = new FreightRun({}, elevation)
const start = run.clock.utcMs
let reloads = 0,
  cash = 0
function reload(slot = 'voyage') {
  const view = { ...cabin, mode: slot === 'port' ? 'office' : run.helm ? 'helm' : 'exterior' }
  const saved = encode(run, view, slot)
  run = decode(saved, { nav, elevation, plan }).trip
  assert.equal(encode(run, view, slot), saved)
  assert.equal(run.balance, cash)
  reloads++
}
for (let i = 0; i < 10; i++) {
  const condition = ['quiet', 'fuse', 'wind', 'fuse', 'quiet'][i % 5]
  assert.ok(changePassage(run, condition))
  assert.equal(run.port, i % 2 ? 'valdora' : 'seeburg')
  if (i === 4) {
    // Drop a job after we have earned money and bought the equipment.
    // A retry can leave gaps between invoice numbers, never phantom fees.
    assert.equal(legacyBooking(run, 'optics'), '')
    assert.equal(commitPlacement(plan, run, run.freight[0].id, 'P03', 0), '')
    run.helm = run.sealed = true
    assert.equal(run.leave(checks), '')
    flyDeparture(run)
    assert.ok(recover(run))
    reload('port')
  }
  const heavy = i % 4 === 1 || i % 4 === 2
  assert.equal(legacyBooking(run, heavy ? 'machinery' : 'optics'), '')
  const id = run.job.id
  for (const lot of run.job.manifest) {
    const suggested = advice(plan, run, lot, i % 2)?.best
    if (i) assert.ok(suggested)
    const { bay, rotation } = suggested || { bay: 'P03', rotation: 0 }
    assert.equal(commitPlacement(plan, run, lot, bay, rotation), '')
    advance(run, 21.23)
    reload()
  }
  run.helm = run.sealed = true
  assert.equal(run.leave(checks), '')
  flyDeparture(run)
  let repaired = false
  for (let n = 0; n < 9000 && !run.port; n++) {
    if (run.gyropilot.state === 'blown' && i % 5 === 1) {
      run.helm = false
      for (const operation of ['isolate', 'replace', 'restore']) {
        assert.equal(service(run, operation), '')
        advance(run, 0.31)
        reload()
        advance(run, 2.69)
      }
      run.helm = true
      repaired = true
    }
    if (run.phase === 'cruise' && n % 1651 === 0) reload()
    const keys = run.phase === 'cruise' ? manualApproach(run) : {}
    advance(run, 0.1, keys)
  }
  assert.equal(run.phase, 'secured')
  advance(run, 2.5)
  unloadDue(run)
  const { receipt } = settle(run, id)
  assert.equal(receipt.id, id)
  assert.equal(receipt.opening, cash)
  assert.equal(repaired, i % 5 === 1)
  assert.equal(receipt.sparesUsed, Number(repaired))
  const parts = condition === 'fuse' ? (repaired ? 18 : 30) : 0
  cash += (heavy ? 900 : 480) - Math.round((receipt.kg * 18) / 100) - parts
  assert.equal(receipt.balance, cash)
  reload('port')
  if (i === 0) {
    assert.equal(fit(run), '')
    cash -= 280
    reload('port')
  }
  for (const bill of run.receipts) assert.deepEqual(settle(run, bill.id).receipt, bill)
  assert.equal(run.balance, cash)
  assert.equal(run.receipts.length, i + 1)
  assert.equal(run.freight.length, 0)
  console.log(id, run.from, condition, new Date(receipt.utc).toISOString(), receipt.fuse, cash, 'ℳ')
}
assert.equal(run.serial, 11)
assert.ok(run.clock.utcMs - start > 86400000)
assert.equal(reloads, 73)
console.log('Verified ten deliveries past midnight, one release, one purchase and', reloads, 'restores.')
