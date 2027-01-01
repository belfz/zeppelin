import assert from 'node:assert/strict'
import { readFileSync, readdirSync } from 'node:fs'
import { reliefPixels } from '../src/passage/chart.js'
import { contactWatch } from '../src/passage/contact.js'
import { groundStep } from '../src/passage/relief.js'
import { observerAt } from '../src/passage/route.js'
import { groundSurface } from '../src/passage/surface.js'
import { decode, encode, format } from '../src/passage/snapshot.js'
import { nav, plan, terrain } from './dispatch-fixture.mjs'
import { record, restore } from './drop-fixture.mjs'

// The synchronous atlas and the worker paint the same paper. Neither
// path should stream hundreds of thousands of local tiles at startup.
const built = terrain.stats().built
assert.deepEqual(reliefPixels(terrain), reliefPixels(terrain.survey))
assert.equal(terrain.stats().built, built)

// A 20× tick can carry a wheel, fin or coupling across several cells.
// Near a cache boundary either end of the hull can be in another tile.
for (const sign of [-1, 1]) {
  const centre = sign > 0 ? 95.75 : 0.25
  const post = sign > 0 ? 228 : -132
  const spur = groundSurface({ elevation: (s) => (s === post ? 10 : 0) })
  assert.equal(spur.nearby(centre, 0), 10)
  const tip = centre + 125 * sign
  assert.ok(spur.height(tip, 0) < 10 && spur.height(tip + sign * 12, 0) < 10)
  const hit = spur.sweep(tip, 0, 10, sign * 12, 0, 0)
  assert.ok(Math.abs(hit - Math.abs(tip - post) / 12) < 1e-10)
  assert.equal(spur.sweep(tip, 0, 10.001, sign * 12, 0, 0), Infinity)
}

// Sweep through terrain tile boundaries that also lie on 3 m posts.
// Check grazing and just-clear sweeps with both endpoints clear across
// the same peak, in both directions and after visiting a distant tile.
const d = groundStep
const test = groundSurface(terrain)
let grazes = 0
for (let t = -3840; t <= 3840; t += 384) {
  for (let s = 144000; s <= 156000; s += d) {
    const h = test.height(s, t)
    if (h < 1500 || Math.max(test.height(s, t - d), test.height(s, t + d)) >= h - 0.01) continue
    for (const sign of [-1, 1]) {
      test.height(s - 24576, t + 24576)
      assert.equal(test.sweep(s, t - sign * d, h, 0, sign * 2 * d, 0), 0.5)
      assert.equal(test.sweep(s, t - sign * d, h + 0.001, 0, sign * 2 * d, 0), Infinity)
    }
    grazes++
    break
  }
}
assert.ok(grazes >= 2)

// In this save the pre-Alpine 12 m grid clears the nose by 2.36 m.
// A raised spur now reaches through the hull. Preserve the fix and
// give an old captain a safe restart exactly once.
const packet = JSON.parse(readFileSync('docs/passage/bends/pilot.json', 'utf8'))
packet.survey = 'bergtor'
const { ship: a, clock } = packet.state
Object.assign(a, { s: 151000, t: 2650, altitude: 2478, setAltitude: 2478 })
clock.observer = observerAt(a)
const old = terrain.survey
assert.ok(contactWatch(old, groundSurface(old, 12)).clearance(a) > 2)
assert.ok(contactWatch(terrain).clearance(a) < -12)
const resumed = restore(JSON.stringify(packet))
assert.ok(resumed.clearance > 120)
assert.equal(resumed.ship.s, a.s)
assert.equal(resumed.ship.t, a.t)
assert.equal(resumed.ship.setAltitude, resumed.ship.altitude)
assert.equal(resumed.balance, packet.state.balance)
const updated = record(resumed)
assert.equal(JSON.parse(updated).survey, 'shore')
assert.deepEqual(restore(updated).ship, resumed.ship)
assert.throws(() => restore(JSON.stringify({ ...packet, survey: 'unknown' })), /survey/)

a.altitude = a.setAltitude = 3300
clock.observer = observerAt(a)
assert.deepEqual(restore(JSON.stringify(packet)).ship, a)
// The playtest packs contain originals from several chart revisions.
// A 25 cm low pass can meet the new bank for the first time on load.
// Keep trim and check held altitude through a second export.
const inland = { elevation: terrain.inlandElevation }
for (const [s, t, heading, height] of [
  [299395, -10926, 112, 823.86],
  [-326, 10270, 120, 415.86],
]) {
  const draft = structuredClone(packet)
  const a = draft.state.ship
  Object.assign(a, { s, t, heading, pitch: 0, roll: 0, altitude: height, setAltitude: height })
  draft.state.clock.observer = observerAt(a)
  const before = contactWatch(inland).clearance(a)
  const now = contactWatch(terrain).clearance(a)
  assert.ok(Math.abs(before - 0.25) < 0.001 && now < 0)
  for (const survey of [undefined, 'bergtor', 'alpine']) {
    const fixed = restore(JSON.stringify({ ...draft, survey }))
    assert.ok(Math.abs(fixed.clearance - 12) < 0.001)
    assert.ok(fixed.ship.altitude - height < 16)
    assert.equal(fixed.ship.setAltitude, fixed.ship.altitude)
    assert.equal(fixed.ship.s, s)
    assert.equal(fixed.ship.t, t)
    assert.equal(fixed.ship.heading, heading)
    assert.deepEqual(restore(record(fixed)).ship, fixed.ship)
  }
  a.altitude += 5
  a.setAltitude = a.altitude
  draft.state.clock.observer = observerAt(a)
  for (const survey of [undefined, 'bergtor', 'alpine', 'shore'])
    assert.deepEqual(restore(JSON.stringify({ ...draft, survey })).ship, a)
}

let saves = 0
for (const path of readdirSync('docs', { recursive: true })) {
  if (!path.endsWith('.json')) continue
  const raw = readFileSync('docs/' + path, 'utf8')
  if (!raw.includes(format) || JSON.parse(raw).format !== format) continue
  const { trip, cabin, slot, savedAt } = decode(raw, { plan, nav, terrain })
  const restored = restore(encode(trip, cabin, slot, savedAt))
  assert.deepEqual(restored.ship, trip.ship, path)
  assert.equal(restored.balance, trip.balance, path)
  saves++
}
assert.ok(saves >= 56)
console.log('Reopened', saves, 'published flights before and after the survey change.')
console.log(
  'Verified the 20× hull bound,',
  grazes,
  'real grazing crossings and legacy grid migration.',
)
