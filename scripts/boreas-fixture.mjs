import assert from 'node:assert/strict'
import { prepared, unloadDue } from './dispatch-fixture.mjs'
import { flyDeparture } from './departure-fixture.mjs'
import { atField, restore, record } from './drop-fixture.mjs'
import { completeAlpine, flyToMast } from './tally-fixture.mjs'
import { fitBoreas } from '../src/passage/drop/boreas.js'
import { settle } from '../src/passage/settlement.js'

// Pay for the drive via the normal account. Cache the validated berth
// file, never a shared ship. All comparisons start from the same crossing.
let source
export function workshopLoad() {
  if (!source) {
    const r = prepared({ scenario: 'quiet', skySeed: 1647, utcMs: Date.UTC(1936, 5, 1, 7, 10) })
    flyDeparture(r)
    unloadDue(flyToMast(r))
    settle(r, r.job.id)
    assert.equal(r.port, 'valdora')
    completeAlpine(r)
    settle(flyToMast(r), r.job.id)
    assert.equal(r.port, 'seeburg')
    r.helm = false
    source = record(r)
  }
  return restore(source)
}
export function equipped(grade) {
  const r = workshopLoad()
  for (let n = 1; n <= grade; n++) assert.equal(fitBoreas(r, n), '')
  return r
}
export function rig(grade, opts = {}) {
  return atField({ carrier: equipped(grade), key: 'ridge', ...opts })
}
