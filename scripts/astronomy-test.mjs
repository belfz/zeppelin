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
