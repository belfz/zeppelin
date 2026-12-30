import assert from 'node:assert/strict'
import { prepared, advance } from './dispatch-fixture.mjs'
import { flyDeparture } from './departure-fixture.mjs'
import { atField, restore, record } from './drop-fixture.mjs'
import { sendCase, flyToMast } from './tally-fixture.mjs'
import { fitBoreas } from '../src/passage/drop/boreas.js'
import { settle } from '../src/passage/settlement.js'

// Pay for the drive via the normal account. Cache the validated berth
// file, never a shared ship. All comparisons start from the same crossing.
let source
export function workshopLoad() {
  if (!source) {
    const r = prepared({ scenario: 'quiet', skySeed: 1647, utcMs: Date.UTC(1936, 5, 1, 7, 10) })
    flyDeparture(r)
    settle(flyToMast(r), r.job.id)
    assert.equal(r.port, 'valdora')
    atField({ key: 'alpine', carrier: r })
    for (let i = 0; i < 3; i++) {
      advance(r, 16)
      for (let j = 0; j < 320 && !r.station.parked; j++) advance(r, 0.1)
      assert.equal(sendCase(r, i).location, 'delivered')
    }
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
