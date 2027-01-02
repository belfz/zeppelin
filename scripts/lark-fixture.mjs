// Earn the Lark on one continuous account from a new game. The seed has
// two faults in eight legs, then a single raider on the next machinery job.
import assert from 'node:assert/strict'
import { FreightRun } from '../src/passage/freight.js'
import { commitPlacement } from '../src/passage/stowage.js'
import { fitEquipment } from '../src/passage/fitting.js'
import { settle } from '../src/passage/settlement.js'
import { service } from '../src/passage/gyropilot.js'
import { checks, advance, plan, terrain, manualApproach, unloadDue } from './dispatch-fixture.mjs'
import { completeAlpine, flyToMast } from './tally-fixture.mjs'
import { flyDeparture } from './departure-fixture.mjs'
import { record, restore } from './drop-fixture.mjs'

export function depart(run, key = 'machinery') {
  assert.equal(run.book(key, plan), '')
  for (const [i, id] of run.job.manifest.entries())
    assert.equal(commitPlacement(plan, run, id, i ? 'S05' : 'P03', 0), '')
  run.sealed = run.helm = true
  assert.equal(run.leave(checks), '')
  flyDeparture(run)
  return run
}

let paid
export function larkAccount() {
  if (paid) return restore(paid)
  const run = new FreightRun(
    { from: 'seeburg', skySeed: 10246, utcMs: Date.UTC(1936, 5, 1, 10, 23), compression: 20 },
    terrain,
  )
  for (let i = 0; i < 8; i++) {
    depart(run, i % 2 ? 'machinery' : 'optics')
    assert.equal(run.pirateDue, null)
    assert.equal(run.breakage, null)
    for (let n = 0; n < 12000 && !run.port; n++) {
      if (run.gyropilot.state === 'blown' && i === 6) {
        run.helm = false
        for (const operation of ['isolate', 'replace', 'restore']) {
          assert.equal(service(run, operation), '')
          advance(run, 2.2)
        }
        run.helm = true
      }
      advance(run, 0.1, run.phase === 'cruise' ? manualApproach(run) : {})
    }
    assert.equal(run.phase, 'secured')
    unloadDue(run)
    const { receipt } = settle(run, run.job.id)
    assert.ok(receipt && receipt.net > 0)
  }
  paid = record(run, 'port')
  return restore(paid)
}

// Fund a last-item purchase without changing a balance or invoice.
export function fullWorkshop() {
  const r = larkAccount()
  for (const id of ['sight', 'trim', 'boreas-1', 'boreas-2']) assert.equal(fitEquipment(r, id), '')
  for (let i = 0; i < 2; i++) {
    completeAlpine(r)
    assert.ok(!settle(flyToMast(r), r.job.id).error)
  }
  assert.ok(r.balance >= 4200)
  return restore(record(r, 'port'))
}

export function fittedLark() {
  const run = larkAccount()
  assert.equal(fitEquipment(run, 'lark'), '')
  return restore(record(run, 'port'))
}

// A quiet crossing with room over the lakes to practise free flight.
export function openFlight() {
  const run = depart(fittedLark(), 'optics')
  advance(run, 55)
  assert.equal(run.phase, 'cruise')
  assert.equal(run.pirateDue, null)
  return restore(record(run))
}

export function patrolFlight() {
  const run = depart(fittedLark())
  // Leave several seconds of real time for the player to look around.
  assert.ok(run.pirateDue)
  for (
    let i = 0;
    i < 12000 && run.pirateDue - run.clock.utcMs > 160000 && run.phase === 'cruise';
    i++
  )
    advance(run, 0.1)
  assert.equal(run.phase, 'cruise')
  assert.ok(run.pirateDue > run.clock.utcMs && run.pirateDue - run.clock.utcMs <= 160000)
  return restore(record(run))
}
