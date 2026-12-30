import assert from 'node:assert/strict'
import { readFileSync, writeFileSync } from 'node:fs'
import { Aurora, defaultChance, nightOf, nightPattern } from '../src/aurora.js'
import { VoyageClock } from '../src/voyage-clock.js'
import { skyAt } from '../src/astronomy.js'
import { advance, manualApproach, prepared, terrain, nav, plan } from './dispatch-fixture.mjs'
import { flyDeparture } from './departure-fixture.mjs'
import { decode, encode } from '../src/passage/snapshot.js'

// A playable midnight crossing. Fly an actual loaded ship on its two holds.
// The other bookmark supplies door and light settings, never ship state.
const run = prepared({ scenario: 'quiet', utcMs: Date.parse('1936-06-18T22:39:40.252Z'), skySeed: 211 })
flyDeparture(run)
advance(run, 326.7 - run.realSeconds)
run.setCompression(1)
run.helm = false
const { cabin } = JSON.parse(readFileSync('docs/passage/bookmarks/02-silver-pass.json'))
Object.assign(cabin.walk, { x: 76.72, y: -12.06, yaw: 2.7, pitch: 0.142 })
function sample(name, run, cabin) {
  const path = 'docs/aurora/' + name + '.json'
  const file = encode(run, cabin) + '\n'
  if (process.argv.includes('--write')) writeFileSync(path, file)
  const stored = readFileSync(path, 'utf8')
  // Independently validate the distributed file. Allow the last few bits
  // of floating point motion to vary across runtimes and architectures.
  const reduce = (raw) => JSON.parse(raw, (_, n) => (typeof n === 'number' ? +n.toFixed(7) : n))
  const restored = decode(stored, { terrain, nav, plan })
  assert.deepEqual(reduce(encode(restored.trip, restored.cabin)), reduce(file))
  return restored
}
const { trip } = sample('northern-pass', run, cabin)
assert.equal(trip.clock.utcMs, Date.parse('1936-06-18T23:59:56.000Z'))
assert.equal(trip.skySeed, 211)

// Fly the opposite direction on the same night, looking west at
// Seeburg. This second save leaves about half a minute to order Slow.
const inbound = prepared({
  from: 'valdora',
  scenario: 'quiet',
  utcMs: Date.parse('1936-06-18T20:12:00Z'),
  skySeed: 211,
})
flyDeparture(inbound)
while (inbound.realSeconds < 1300 && inbound.approach.along > 1230)
  advance(inbound, 0.1, manualApproach(inbound))
const helm = JSON.parse(readFileSync('docs/passage/bookmarks/03-final.json')).cabin
const { trip: final } = sample('seeburg', inbound, helm)
assert.equal(final.to, 'seeburg')
assert.ok(final.approach.along > 1225 && final.approach.along <= 1230)
assert.equal(nightOf(trip.clock), nightOf(final.clock))
for (let i = 0; i < 1800 && !final.port; i++)
  advance(final, 0.1, final.phase === 'cruise' ? manualApproach(final) : {})
assert.equal(final.port, 'seeburg')

// Every visit to a local night sees a single sample. Test old files on
// import too, since the user's local preference must never enter a save.
const epoch = nightOf(trip.clock)
let selected = 0
for (let i = 0; i < 100000; i++) {
  const pattern = nightPattern(131, epoch + i)
  assert.ok(pattern.draw >= 0 && pattern.draw < 1)
  if (pattern.draw * 100 < defaultChance) selected++
}
assert.equal(selected, 34959)
for (const longitude of [-174, -30, 0, 9.5, 78, 162]) {
  const day = Date.UTC(1936, 5, 19)
  for (const hour of [-7, -2, -1, 0, 1, 2, 7]) {
    const utcMs = day + (hour - longitude / 15) * 3600000
    assert.equal(nightOf({ utcMs, observer: { longitude } }), epoch)
  }
}
const dark = { sun: { geometric: -20 } }
const clock = new VoyageClock({ rate: 0, utcMs: trip.clock.utcMs })
const model = new Aurora(131)
assert.equal(model.chance, 35)
for (const chance of [0, 35, 100]) {
  model.chance = chance
  for (let i = 1; i <= 180; i++) {
    clock.setTime(trip.clock.utcMs + i * 86400000)
    model.update(clock, dark, null, 1 / 60)
    const expected = nightPattern(131, epoch + i)
    assert.deepEqual(model.pattern, expected)
    assert.equal(model.brightness > 0, expected.draw * 100 < chance)
    clock.setTime(clock.utcMs + 25000)
    const sample = model.pattern
    model.update(clock, dark, null, 1 / 20)
    assert.equal(model.pattern, sample)
  }
}

const watch = new Aurora(0)
const update = (r) => watch.update(r.clock, skyAt(r.clock), r, 1 / 60)
update(trip)
const display = watch.pattern
assert.ok(display.draw > 0 && display.draw < 0.35 && watch.brightness > 0)
const before = watch.brightness
trip.pause(true)
advance(trip, 40)
update(trip)
assert.equal(watch.brightness, before)
trip.pause(false)
for (const rate of [5, 10, 20, 1]) {
  trip.setCompression(rate)
  advance(trip, 1)
  update(trip)
  assert.equal(watch.pattern, display)
}
assert.equal(new Date(trip.clock.utcMs).getUTCDate(), 19)
const midnight = encode(trip, cabin)
const { trip: restored } = decode(midnight, { terrain, nav, plan })
const reloaded = new Aurora(837)
reloaded.update(restored.clock, skyAt(restored.clock), restored, 1 / 30)
assert.deepEqual(reloaded.pattern, display)
assert.equal(reloaded.brightness, watch.brightness)
assert.equal(reloaded.seconds, watch.seconds)
for (const seed of [-1, 0x100000000, 4.2, true, '5', null]) {
  const bad = JSON.parse(midnight)
  bad.state.skySeed = seed
  assert.throws(() => decode(JSON.stringify(bad), { terrain, nav, plan }), /night sky/)
}

// A setting change reuses the draw and fades smoothly on a paused frame.
for (const fps of [20, 30, 60, 144]) {
  for (const target of [0, 100]) {
    watch.chance = target
    let level = watch.visibility
    for (let i = 1; i <= fps * 2; i++) {
      watch.update(trip.clock, dark, trip, 1 / fps)
      assert.equal(watch.pattern, display)
      assert.ok(Math.abs(watch.visibility - level) < 1 / fps)
      if (i === fps) assert.ok(watch.visibility > 0.4 && watch.visibility < 0.6)
      level = watch.visibility
    }
    assert.equal(watch.visibility, target / 100)
  }
}
// Actual ephemeris through sunset and sunrise sampled at high cruise speed.
const evening = new VoyageClock({ utcMs: Date.UTC(1936, 5, 18, 18) })
let peak = 0,
  last = 0
for (let i = 0; i < 1981; i++) {
  const sky = skyAt(evening)
  watch.update(evening, sky, null, 1 / 20)
  if (sky.sun.geometric >= -6) assert.equal(watch.brightness, 0)
  assert.ok(Math.abs(watch.visibility - last) < 0.02)
  last = watch.visibility
  peak = Math.max(peak, last)
  evening.utcMs += 20000
}
assert.equal(peak, 1)
assert.equal(last, 0)
model.chance = 100
for (const [cover, v] of [
  [0, 1],
  [0.5, 0.5],
  [1, 0],
]) {
  model.update(clock, { ...dark, cloudCover: cover }, null, 1 / 60)
  assert.equal(model.visibility, v)
}
console.log(
  'Auroras · ' +
    selected +
    ' of 100,000 nights at 35%, dusk, midnight, dawn, fade, cover, pause, clock rates and saved motion verified.',
)
