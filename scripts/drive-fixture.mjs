import assert from 'node:assert/strict'
import { equip } from '../src/passage/airship.js'
import { driveFor } from '../src/passage/drive.js'
import { route, tick } from '../src/passage/route.js'
import { recover } from '../src/passage/settlement.js'
import { advance } from './dispatch-fixture.mjs'
import { consignment, record, restore } from './drop-fixture.mjs'
import { fuelWorkshop, tradeFitting } from './fuel-fixture.mjs'
import { completeAlpine } from './tally-fixture.mjs'

// Earn enough for either branch and a switch. Replay the paid checkpoint
// for each build so every save can pass the actual equipment audit.
let checkpoint
export function driveWorkshop(...parts) {
  if (!checkpoint) {
    const r = fuelWorkshop(0)
    for (let i = 0; i < 18; i++) {
      completeAlpine(r)
      assert.ok(recover(r))
    }
    checkpoint = record(r, 'port')
  }
  const yard = restore(checkpoint)
  for (const id of parts) tradeFitting(yard, id)
  return yard
}

// Start well clear of the sheltered mast and automatic slowdown. Steer
// the same eastbound leg in calm air or a crosswind with the real pilot.
export function driveLeg(
  carrier,
  { scenario = 'quiet', rate = 1, speed = route.cruise, key = 'optics' } = {},
) {
  const r = consignment({ carrier, key, scenario })
  const a = r.ship
  Object.assign(a, { s: 60000, t: 0, heading: route.course, altitude: 3500, pitch: 0, roll: 0 })
  equip(a, speed, driveFor(r))
  r.setCompression(rate)
  assert.equal(r.order('plot'), '')
  a.heading = a.setHeading
  assert.equal(r.order('altitude'), '')
  advance(r, tick)
  assert.equal(r.rate, rate)
  return r
}
