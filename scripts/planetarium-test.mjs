import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { Matrix3, Vector3 } from 'three'
import { skySampler } from '../src/astronomy.js'
import { VoyageClock } from '../src/voyage-clock.js'

// Generated independently from XEphem's own catalogue, ephemeris and
// Galactic coordinate system. See docs/stargazing/reference/README.md.
const reference = JSON.parse(readFileSync('docs/stargazing/reference/xephem.json'))
assert.equal(reference.watches.length, 9)
assert.deepEqual(
  reference.bodies.map(([name]) => name),
  ['Sun', 'Moon'],
)
const rad = Math.PI / 180
function j2000([hours, degrees]) {
  const a = hours * 15 * rad,
    d = degrees * rad
  return new Vector3(Math.cos(d) * Math.cos(a), Math.cos(d) * Math.sin(a), Math.sin(d))
}
function ship([azimuth, altitude], heading) {
  const a = (azimuth - heading) * rad,
    h = altitude * rad
  return new Vector3(-Math.cos(h) * Math.cos(a), Math.sin(h), -Math.cos(h) * Math.sin(a))
}

// Cross-match by direction, independent of catalogue order and brightness.
// Compare the actual HYG positions on the ship, including their rounding.
const hyg = JSON.parse(readFileSync('public/stars.json')).map(j2000)
const stars = reference.stars.map(([name, coords, ...watches]) => {
  const target = j2000(coords)
  const matches = hyg.filter((v) => v.dot(target) > Math.cos(0.001 * rad))
  assert.equal(matches.length, 1, name + ' must have exactly one HYG match within 0.001°')
  return { name, point: matches[0], watches, group: 'stars' }
})
const plane = reference.plane.map(([longitude, coords, ...watches]) => ({
  name: 'Galactic longitude ' + longitude,
  point: j2000(coords),
  watches,
  group: 'plane',
}))
assert.equal(new Set(stars.map((s) => s.point)).size, 29)
assert.equal(plane.length, 12)

const clock = new VoyageClock({ rate: 0 })
const sample = skySampler()
const limits = { stars: 0.02, plane: 0.01, bodies: 0.002 }
const peak = { stars: 0, plane: 0, bodies: 0 }
const targets = [...stars, ...plane]
for (const [i, [utc, latitude, longitude, altitude]] of reference.watches.entries()) {
  clock.setTime(Date.parse(utc))
  for (const heading of [0, 137.5, 240]) {
    // Frozen clock, same piece of sky, different ship bearings.
    clock.setObserver({ latitude, longitude, altitude, heading })
    const sky = sample(clock)
    const rotation = new Matrix3().fromArray(sky.stars)
    function check(group, name, actual, expected) {
      // Raw azimuth is ill-conditioned near zenith. Compare the full rays.
      const error = actual.angleTo(ship(expected, heading)) / rad
      assert.ok(error < limits[group], [utc, heading, name, error + '°'].join(' · '))
      peak[group] = Math.max(peak[group], error)
    }
    for (const { group, name, point, watches } of targets)
      check(group, name, point.clone().applyMatrix3(rotation), watches[i])
    for (const [name, ...watches] of reference.bodies) {
      const body = sky[name.toLowerCase()]
      check('bodies', name, ship([body.azimuth, body.geometric], heading), watches[i])
    }
  }
}
console.log(
  'XEphem maximum separation in arcseconds',
  Object.entries(peak)
    .map(([group, angle]) => group + ' ' + (angle * 3600).toFixed(2))
    .join(', '),
)
