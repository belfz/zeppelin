import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { repair, spill } from './breakage-fixture.mjs'
import { workshopLoad } from './boreas-fixture.mjs'
import { atField, restore } from './drop-fixture.mjs'
import { advance } from './dispatch-fixture.mjs'
import { finalApproach, inbound } from './field-pilot.mjs'
import { missionWinds } from '../src/passage/logistics.js'
import { fitEquipment } from '../src/passage/fitting.js'

// Two real receipts cover the sight and both grades. Use the same
// flight and weather on an unfitted ship for image and timing comparisons.
export function carrier({ sight = true, grade = 0 } = {}) {
  const r = workshopLoad()
  if (sight) assert.equal(fitEquipment(r, 'sight'), '')
  for (let n = 1; n <= grade; n++) assert.equal(fitEquipment(r, 'boreas-' + n), '')
  return r
}

export function approach({ sight, grade, ...flight } = {}) {
  return atField({ carrier: carrier({ sight, grade }), phase: 18, ...flight })
}

// A second set of approaches uses only the bridge controls from the dock.
export function final(key, { sight = true, grade = 0, distance, lead = 0 } = {}) {
  const flight = { key, carrier: carrier({ sight, grade }), scenario: missionWinds[key] }
  if (!distance) return inbound({ ...flight, lead, reaction: 1.1 })
  const r = finalApproach(flight)
  for (let i = 0; r.station.range > distance && i < 1200; i++) advance(r, 0.1)
  assert.ok(r.station.range <= distance)
  return r
}

// Depart in the other direction with a paid, pre-sight Valdora file.
// Mend the damaged case as on a regular westbound voyage.
export function night() {
  const carrier = restore(readFileSync('docs/parachute/bookmarks/04-workshop.json', 'utf8'))
  assert.equal(fitEquipment(carrier, 'sight'), '')
  carrier.clock.setTime(Date.UTC(1936, 5, 1, 20, 30))
  return inbound({
    carrier,
    key: 'alpine',
    scenario: missionWinds.alpine,
    lead: 22,
    reaction: 1.1,
    onCruise(r) {
      repair(spill(r))
      r.helm = true
    },
  })
}
