import { naturalLight } from '../src/natural-light.js'
import assert from 'node:assert/strict'
import { skyAt, skySampler } from '../src/astronomy.js'
import { VoyageClock, origin } from '../src/voyage-clock.js'

// USNO AltAz tables at sea level, zero time zone. See docs/astronomy.md.
const lake = { latitude: 47.65, longitude: 9.48, altitude: 0, heading: 0 }
const sydney = { ...lake, latitude: -33.87, longitude: 151.21 }
const tromso = { ...lake, latitude: 69.65, longitude: 18.96 }
const at = (utc, observer = lake) => skyAt({ utcMs: Date.parse(utc + 'Z'), observer })
const rad = Math.PI / 180
let worst = 0
for (const [site, utc, name, alt, az] of [
  [lake, '1936-06-01T12:00', 'sun', 63.2, 201.0],
  [lake, '1936-06-01T00:00', 'moon', 8.5, 238.0],
  [lake, '1936-06-01T20:00', 'moon', 24.2, 170.0],
  [sydney, '1936-06-24T02:00', 'sun', 32.7, 359.3],
  [sydney, '1936-06-24T02:00', 'moon', 20.3, 66.0],
  [sydney, '1936-06-24T08:00', 'moon', 41.8, 320.1],
  [tromso, '2026-06-21T12:00', 'sun', 42.5, 203.3],
]) {
  const body = at(utc, site)[name]
  const [x, y, z] = body.direction
  const dot =
    y * Math.sin(alt * rad) - Math.cos(alt * rad) * (x * Math.cos(az * rad) + z * Math.sin(az * rad))
  const error = Math.acos(Math.min(1, dot)) / rad
  assert.ok(error < 0.5, utc + ' ' + name)
  worst = Math.max(worst, error)
}

// Apparent centre crosses the level horizon near 03:30 UTC, distinct from first contact.
assert.ok(at('1936-06-01T03:29').sun.elevation < 0)
assert.ok(at('1936-06-01T03:31').sun.elevation > 0)
assert.ok(Math.abs(at('1936-06-01T01:00').moon.elevation) < 0.2)
for (let hour = 0; hour < 24; hour++) {
  const suffix = 'T' + String(hour).padStart(2, '0') + ':00'
  assert.ok(at('2026-06-21' + suffix, tromso).sun.elevation > 0)
  assert.ok(at('2026-12-21' + suffix, tromso).sun.elevation < 0)
}
let fractionError = 0
for (const [day, expected] of [
  [12, 0.56],
  [16, 0.14],
  [19, 0],
  [22, 0.09],
  [26, 0.42],
]) {
  const { moon } = at('1936-06-' + day + 'T00:00')
  fractionError = Math.max(fractionError, Math.abs(moon.fraction - expected))
  assert.equal(moon.waxing, day >= 22)
}
assert.ok(fractionError < 0.01)
for (const [date, degrees] of [
  ['05T05:22', 180],
  ['12T12:05', 270],
  ['19T05:14', 0],
  ['26T19:23', 90],
]) {
  const moon = at('1936-06-' + date).moon
  assert.ok(Math.abs(Math.sin(((moon.phase - degrees) * rad) / 2)) < Math.sin(0.05 * rad))
}
const sample = skySampler()
const clock = new VoyageClock({ rate: 0 })
const a = sample(clock)
assert.equal(a, sample(clock))
clock.setObserver({ ...origin, heading: origin.heading - 180 })
const b = sample(clock)
assert.equal(a.moon.fraction, b.moon.fraction)
assert.equal(a.moon.limb, b.moon.limb)
assert.ok(Math.abs(a.moon.direction[0] + b.moon.direction[0]) < 1e-10)
assert.ok(Math.abs(a.moon.direction[2] + b.moon.direction[2]) < 1e-10)
// The projected bright limb points at the Sun in either hemisphere.
for (const observer of [lake, sydney]) {
  const { sun, moon } = at('1936-06-24T02:00', observer)
  const d = (sun.azimuth - moon.azimuth) * rad
  assert.equal(Math.sign(Math.sin(moon.limb * rad)), Math.sign(Math.sin(d)))
}
console.log('USNO max separation', worst.toFixed(3), 'degrees, fraction error', fractionError.toFixed(4))

// Great-circle bearing from the Moon (20.3°, 66.0°) to the Sun (32.7°, 359.3°)
// in the rounded USNO Sydney alt/az pair above, signed from local up.
assert.ok(Math.abs(at('1936-06-24T02:00', sydney).moon.limb - (-63.15)) < 0.2)

// A simulated day including local midnight, sunrise, sunset and moonrise.
// One-minute samples should never jump between light regimes.
let previous
let maxChange = 0
const ranges = new Set()
for (let minute = 0; minute <= 1440; minute++) {
  const sky = skyAt({ utcMs: Date.UTC(1936, 2, 7, 12, minute), observer: origin })
  const light = naturalLight(sky)
  const { moon, sun, stars } = sky
  if (moon.elevation <= 0) assert.equal(light.lunar, 0)
  if (sun.elevation < -1) assert.equal(light.solar, 0)
  if (light.lunar > 0.8) ranges.add('moonlight')
  if (light.solar > 0.9) ranges.add('day')
  if (light.civil > 0 && light.civil < 1) ranges.add('twilight')
  for (const [key, value] of Object.entries(light)) {
    assert.ok(value >= 0 && value <= 1)
    if (previous) maxChange = Math.max(maxChange, Math.abs(value - previous[key]))
  }
  for (let i = 0; i < 9; i += 3) assert.ok(Math.abs(Math.hypot(...stars.slice(i, i + 3)) - 1) < 1e-8)
  previous = light
}
assert.equal(ranges.size, 3)
assert.ok(maxChange < 0.1, 'Discontinuity in sky lighting: ' + maxChange)
const unlit = naturalLight(at('1936-03-22T03:00'))
const bright = naturalLight(at('1936-03-07T04:00'))
assert.ok(unlit.lunar === 0 && bright.lunar > 0.7)
console.log('Verified smooth sky lighting across midnight and both horizons.')
