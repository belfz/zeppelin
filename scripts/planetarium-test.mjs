import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { Matrix3, Texture, Vector3 } from 'three'
import { skySampler } from '../src/astronomy.js'
import { createSky } from '../src/sky.js'
import { naturalLight } from '../src/natural-light.js'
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
function direction(longitude, degrees) {
  const a = longitude * rad,
    d = degrees * rad
  return new Vector3(Math.cos(d) * Math.cos(a), Math.cos(d) * Math.sin(a), Math.sin(d))
}
const j2000 = ([hours, degrees]) => direction(hours * 15, degrees)
function ship([azimuth, altitude], heading) {
  const a = (azimuth - heading) * rad,
    h = altitude * rad
  return new Vector3(-Math.cos(h) * Math.cos(a), Math.sin(h), -Math.cos(h) * Math.sin(a))
}

// Cross-match by direction, independent of catalogue order and brightness.
// Compare the actual HYG positions on the ship, including their rounding.
const catalog = JSON.parse(readFileSync('public/stars.json'))
const hyg = catalog.map(j2000)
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
assert.equal(reference.band.length, 8)
const band = reference.plane.map(([lon, ...data]) => [[lon, 0], ...data]).concat(reference.band)

const clock = new VoyageClock({ rate: 0 })
const sample = skySampler()
const background = createSky(new Texture(), new Texture(), new Texture(), catalog, new Texture())
const dome = background.backdrop.children.find((child) => child.isMesh)
const limits = { stars: 0.02, plane: 0.01, bodies: 0.002, band: 0.01 }
const peak = { stars: 0, plane: 0, bodies: 0, band: 0 }
const targets = [...stars, ...plane]
for (const [i, [utc, latitude, longitude, altitude]] of reference.watches.entries()) {
  clock.setTime(Date.parse(utc))
  for (const heading of [0, 137.5, 240]) {
    // Frozen clock, same piece of sky, different ship bearings.
    clock.setObserver({ latitude, longitude, altitude, heading })
    const sky = sample(clock)
    background.update(sky, naturalLight(sky), 1)
    const rotation = new Matrix3().fromArray(sky.stars)
    function check(group, name, actual, expected) {
      // Raw azimuth is ill-conditioned near zenith. Compare the full rays.
      const error = actual.angleTo(expected) / rad
      assert.ok(error < limits[group], [utc, heading, name, error + '°'].join(' · '))
      peak[group] = Math.max(peak[group], error)
    }
    for (const { group, name, point, watches } of targets)
      check(group, name, point.clone().applyMatrix3(rotation), ship(watches[i], heading))
    // Sample the matrix actually sent to the dome. An independent XEphem
    // horizon ray must land at the right Galactic longitude and latitude.
    const galaxy = dome.material.uniforms.shipToGalactic.value
    for (const [[lon, lat], , ...watches] of band)
      check(
        'band',
        'Galactic ' + lon + '°, ' + lat + '°',
        ship(watches[i], heading).applyMatrix3(galaxy),
        direction(lon, lat),
      )
    for (const [name, ...watches] of reference.bodies) {
      const body = sky[name.toLowerCase()]
      check('bodies', name, ship([body.azimuth, body.geometric], heading), ship(watches[i], heading))
    }
  }
}
console.log(
  'XEphem maximum separation in arcseconds',
  Object.entries(peak)
    .map(([group, angle]) => group + ' ' + (angle * 3600).toFixed(2))
    .join(', '),
)
