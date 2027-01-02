import assert from 'node:assert/strict'
import { Scene, Texture, Vector3 } from 'three'
import { skyAt, skySampler } from '../src/astronomy.js'
import { daylightRig } from '../src/daylight.js'
import { obscuration } from '../src/eclipse.js'
import { naturalLight } from '../src/natural-light.js'
import { alongside } from '../src/passage/mooring.js'
import { penumbra } from '../src/passage/penumbra.js'
import { observerAt } from '../src/passage/route.js'
import { createSky } from '../src/sky.js'
import { shipDirection, VoyageClock } from '../src/voyage-clock.js'

const near = (a, b, delta) => assert.ok(Math.abs(a - b) <= delta, a + ' vs ' + b)
const at = (utc, observer) => skyAt({ utcMs: Date.parse(utc + 'Z'), observer })
const port = (id) => observerAt(alongside(id))
const falkenau = port('falkenau')
const seeburg = port('seeburg')
const valdora = port('valdora')

// Equal discs a radius apart intersect in two 120° sectors minus two triangles.
near(obscuration(2, 2, 2), 2 / 3 - Math.sqrt(3) / (2 * Math.PI), 1e-14)
assert.equal(obscuration(1, 1, 0), 1)
assert.equal(obscuration(1, 1.5, 0.5), 1)
assert.equal(obscuration(1, 0.5, 0.5), 0.25)
assert.equal(obscuration(1, 0.5, 1.5), 0)
assert.equal(obscuration(1, 0.5, 1.500001), 0)
for (const radius of [0.91, 1, 1.08]) {
  let prev = 1
  for (let i = 0; i <= 2100; ++i) {
    const d = i / 1000
    const area = obscuration(1, radius, d)
    assert.ok(area >= 0 && area <= prev)
    near(area, radius ** 2 * obscuration(radius, 1, d), 1e-10)
    prev = area
  }
  for (const contact of [Math.abs(radius - 1), radius + 1])
    near(
      obscuration(1, radius, Math.max(contact - 1e-8, 0)),
      obscuration(1, radius, contact + 1e-8),
      1e-8,
    )
}

// Find the switch in the production geometry, independently of any
// peak or duration estimate. UT1 vs UTC is below the tolerances here.
function contact(stamp, site, inside, entering, tolerance) {
  const centre = Date.parse(stamp + 'Z')
  const after = (time) => inside(skyAt({ utcMs: time, observer: site })) === entering
  let a = centre - 60000,
    b = centre + 60000
  assert.ok(!after(a) && after(b), stamp)
  while (b - a > 1) {
    const m = Math.floor((a + b) / 2)
    if (after(m)) b = m
    else a = m
  }
  near(b - centre, 0, tolerance * 1000)
  return new Date(b).toISOString().slice(11, 23)
}
const total = ({ sun }) => sun.eclipse?.obscuration === 1
const annular = ({ sun, moon }) => sun.eclipse?.separation <= sun.angularRadius - moon.angularRadius
const partial = ({ sun }) => sun.eclipse?.obscuration > 0
// NASA RP 1398, table 17 (Munich). USNO, Albuquerque, station height 100 m.
const munich = { ...falkenau, latitude: 48 + 8 / 60, longitude: 11 + 34 / 60, altitude: 530 }
const nm = { ...seeburg, latitude: 35.084, longitude: -106.651, altitude: 100 }
const solar = [
  contact('1999-08-11T09:16:20.6', munich, partial, true, 12),
  contact('1999-08-11T10:37:12.3', munich, total, true, 8),
  contact('1999-08-11T10:39:20.1', munich, total, false, 8),
  contact('1999-08-11T12:01:25.8', munich, partial, false, 12),
  contact('2023-10-14T16:34:31.5', nm, annular, true, 5),
  contact('2023-10-14T16:39:18.5', nm, annular, false, 5),
]
console.log('Munich C1–C4 and Albuquerque C2–C3 (UTC)', solar.join(' '))
const ring = at('2023-10-14T16:36:54.1', nm)
near(ring.sun.eclipse.obscuration, 0.897, 0.001)
const sunset = at('2026-08-12T18:17', seeburg)
near(sunset.sun.eclipse.obscuration, 0.9, 0.001)
near(sunset.sun.azimuth, 289, 0.1)
near(sunset.sun.elevation, 3, 0.04)
const peak = '1999-08-11T10:38'
const dark = at(peak, falkenau)
assert.ok(total(dark))
near(at(peak, seeburg).sun.eclipse.obscuration, 0.9623, 0.001)
near(at(peak, valdora).sun.eclipse.obscuration, 0.9673, 0.001)
assert.ok(total(at('1999-08-11T10:41:30', valdora)))
assert.ok(!total(at('1999-08-11T10:41:30', falkenau)))
const turned = { ...falkenau, heading: 126, pitch: 5, roll: 9 }
assert.deepEqual(at(peak, turned).sun.eclipse, dark.sun.eclipse)
assert.notDeepEqual(at(peak, { ...turned, altitude: 4000 }).sun.eclipse, dark.sun.eclipse)

// Independently recompute the full ephemeris 20 km either side of the
// airfield. Its western slopes go dark first and brighten first too.
const field = penumbra()
const direction = ({ azimuth, elevation }) =>
  new Vector3(...shipDirection(azimuth, elevation, 90)).multiply(new Vector3(-1, 1, -1))
for (const time of ['10:37:05', '10:38:48']) {
  const utc = '1999-08-11T' + time
  const observer = alongside('falkenau')
  const sample = at(utc, falkenau)
  const base = naturalLight(sample)
  const lamp = direction(sample.sun)
  field.update(sample, lamp, direction(sample.moon))
  const {
    shadowAxis: { value: axis },
    shadowProfile: { value: profile },
  } = field.uniforms
  const fills = [-20000, 20000].map((east) => {
    const p = new Vector3(east, 0, 0)
    const separation = p.addScaledVector(lamp, -p.dot(lamp)).sub(axis).length()
    const knot = 12 + (separation - axis.w) / 4000
    const i = 2 * Math.floor(knot),
      t = knot % 1
    const offset = (j) => profile[i + j] * (1 - t) + profile[i + j + 2] * t
    const local = naturalLight(at(utc, observerAt({ ...observer, s: observer.s + east })))
    near(base.solar + offset(0), local.solar, 0.0002)
    near(base.diffuse + offset(1), local.diffuse, 0.001)
    return offset(1)
  })
  assert.equal(fills[0] < fills[1], time === '10:37:05')
}
field.update(sunset, direction(sunset.sun), direction(sunset.moon))
assert.ok(field.uniforms.shadowAxis.value.w < 0)

// EclipseWise DE430 lunar contacts, 21 January 2019. Umbra projected
// into the local disc must cross the correct limb, not just darken it.
const penumbral = ({ moon }) => !!moon.shadow
const umbra = ({ moon: { shadow: s } }) => !!s && Math.hypot(s.x, s.y) < s.umbra + 1
const red = ({ moon }) => moon.shadow?.transmission === 0
const lunar = ['02:36:08', '03:33:35', '04:41:04', '05:43:40', '06:51:05', '07:48:29'].map((time, i) =>
  contact('2019-01-21T' + time, seeburg, [penumbral, umbra, red, red, umbra, penumbral][i], i < 3, 25),
)
console.log('Lunar P1 U1 U2 U3 U4 P4 (UTC)', lunar.join(' '))
const incoming = at('2019-01-21T04:00', seeburg)
const deep = at('2019-01-21T05:12', seeburg)
const outgoing = at('2019-01-21T06:15', seeburg)
assert.ok(incoming.moon.shadow.x < 0 && incoming.moon.shadow.y > 0)
assert.ok(outgoing.moon.shadow.x > 0 && outgoing.moon.shadow.y < 0)
assert.ok(deep.moon.fraction > 0.999 && red(deep))
assert.deepEqual(deep.moon.shadow, at('2019-01-21T05:12', { ...seeburg, heading: 150 }).moon.shadow)
near(deep.moon.azimuth, 280.3, 0.04)
near(deep.moon.elevation, 17.5, 0.04)
let previous = 1
for (let minute = 120; minute <= 480; minute++) {
  const { moon } = skyAt({ utcMs: Date.UTC(2019, 0, 21, 0, minute), observer: seeburg })
  const value = moon.shadow?.transmission ?? 1
  assert.ok(value >= 0 && value <= 1 && Math.abs(value - previous) < 0.022)
  assert.ok(minute <= 312 ? value <= previous : value >= previous)
  previous = value
}
assert.equal(previous, 1)

// Exercise the actual sky uniforms and light rig, including consecutive
// edits to an observer at one paused instant, and leaving an eclipse.
const rig = daylightRig(new Scene())
const dome = createSky(new Texture(), new Texture(), new Texture(), [], new Texture())
const [mesh, stars] = dome.backdrop.children
const u = mesh.material.uniforms
function draw(sample) {
  const light = naturalLight(sample)
  rig.set(sample, light)
  dome.update(sample, light, 1)
  near(rig.sun.intensity, 3.27 * light.solar, 1e-10)
  near(rig.moonlight.intensity, 0.135 * light.lunar, 1e-10)
  return light
}
assert.ok(draw(ring).solar > 0.1 && u.transit.value.w === 0)
assert.ok(draw(sunset).solar > 0)
near((u.toMoon.value.angleTo(u.toSun.value) * 180) / Math.PI, sunset.sun.eclipse.separation, 1e-8)
assert.equal(draw(dark).solar, 0)
assert.equal(u.transit.value.w, 1)
assert.ok(stars.visible)
draw(at('1999-08-11T10:37:05', falkenau))
assert.ok(u.glint.value.w > 0.8 && u.transit.value.w === 0)
near(
  (new Vector3().copy(u.glint.value).angleTo(u.toSun.value) * 180) / Math.PI,
  dark.sun.angularRadius,
  0.0001,
)
assert.equal(draw(deep).lunar, 0)
assert.ok(u.earthShadow.value.w > 0 && u.transit.value.x === 0)
const ordinary = at('1999-08-12T10:38', falkenau)
assert.equal(draw(ordinary).solar, 1)
assert.ok(!stars.visible && u.earthShadow.value.w === 0)
const hidden = { ...dark, sun: { ...dark.sun, geometric: -3, elevation: -3 } }
assert.deepEqual(draw(hidden), naturalLight({ ...hidden, sun: { ...hidden.sun, eclipse: null } }))
assert.equal(u.transit.value.x, 0)
const clock = new VoyageClock({
  observer: falkenau,
  utcMs: Date.parse('1999-08-11T10:37:05.100Z'),
  rate: 0,
})
const read = skySampler()
const a = read(clock)
clock.tick(100)
clock.tick(800)
assert.equal(read(clock), a)
clock.rate = 1
clock.tick(1500)
assert.ok(total(read(clock)) && !total(a))
clock.setObserver(seeburg)
assert.ok(!total(read(clock)))
clock.rate = 3600
clock.tick(2500)
assert.ok(read(clock).sun.eclipse?.obscuration < 0.5)
console.log('Eclipse geometry, sky masks, illumination, contact sampling and recovery verified.')
