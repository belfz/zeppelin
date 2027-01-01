import assert from 'node:assert/strict'
import { DataUtils } from 'three'
import { terrain } from './dispatch-fixture.mjs'
import { airway, saddle } from '../src/passage/airway.js'
import { crossings } from '../src/passage/crossings.js'
import { outposts } from '../src/passage/drop/outposts.js'
import { safeSite } from '../src/passage/drop/station.js'
import { localRelief, localStep, maxDisplacement } from '../src/passage/local-relief.js'
import { ports } from '../src/passage/route.js'

// The offline primitives suffice, even in Node with no browser or Worker.
// No geometry, compass, graphics scale or camera position enters the API.
const survey = terrain.survey ?? terrain
const { elevation, waterline, ceiling } = survey
const fine = localRelief({ elevation, waterline, ceiling })
const baseline = fine.stats()
assert.equal(localStep, 16)
assert.equal(baseline.built, 0)
assert.ok(baseline.bytes < 1024 ** 2)
const near = (a, b) => assert.ok(Math.abs(a - b) < 1e-6, a + ' vs ' + b)
function unchanged(s, t) {
  assert.equal(fine.elevation(s, t), elevation(s, t), 'protected ' + [s, t])
  assert.equal(fine.waterline(s, t), waterline(s, t))
  // Check GPU posts independently of the direct valley sampling shortcut.
  if (!(s % localStep) && !(t % localStep))
    assert.equal(fine.offset(s / localStep, t / localStep), 0)
}

// Read every boundary from the other side after colliding in the same
// cache slots, then revisit it after a cold load. Check the finite
// differences used for illumination as well as positions.
function samples(grid, s, t) {
  const h = grid.elevation
  return [h(s, t), h(s + 12, t) - h(s - 12, t), h(s, t + 12) - h(s, t - 12)]
}
const points = []
let nonzero = 0
for (const [x, y] of [
  [150016, 2688],
  [145792, -120704],
  [-9600, -33024],
]) {
  for (let i = 0; i < 99; i++) {
    const s = x + (i % 3) * 128,
      t = y + i * 8
    for (const [a, b] of [
      [s, t],
      [x + i * 8, y + 128],
    ]) {
      const expected = samples(fine, a, b)
      for (const sign of [-1, 1]) {
        near(fine.elevation(a + sign * 1e-8, b), expected[0])
        near(fine.elevation(a, b + sign * 1e-8), expected[0])
      }
      if (expected[0] !== elevation(a, b)) nonzero++
      points.push({ a, b, expected })
    }
  }
}
assert.ok(nonzero > 500, 'seam fixtures must exercise real relief')
const again = localRelief(survey)
for (const { a, b, expected } of points.reverse()) {
  fine.elevation(a + 8192, b - 8192)
  const built = fine.stats().built
  assert.deepEqual(samples(fine, a, b), expected)
  assert.ok(fine.stats().built > built)
  assert.deepEqual(samples(again, a, b), expected)
}

// Bounded, lossless half-float corrections, including off-grid
// interpolation on a negative coordinate and cache eviction in a jump.
// A conservative ceiling query must not wait for or generate any detail.
let highest = -Infinity,
  lowest = Infinity
for (let n = 0; n < 550; n++) {
  const i = ((n * 911) % 20117) - 810,
    j = ((n * 619) % 12431) - 8119
  const s = i * localStep,
    t = j * localStep
  const built = fine.stats().built
  const peak = fine.ceiling(s, t, s + 256, t + 256)
  assert.equal(fine.stats().built, built)
  for (let y = j; y <= j + 16; y++)
    for (let x = i; x <= i + 16; x++) {
      const d = fine.offset(x, y)
      assert.equal(DataUtils.fromHalfFloat(DataUtils.toHalfFloat(d)), d)
      assert.ok(fine.elevation(x * localStep, y * localStep) <= peak)
      highest = Math.max(d, highest)
      lowest = Math.min(d, lowest)
    }
  const interpolated =
    (fine.offset(i, j) * 3 +
      fine.offset(i + 1, j) +
      fine.offset(i, j + 1) * 3 +
      fine.offset(i + 1, j + 1)) /
    8
  near(fine.elevation(s + 4, t + 8), elevation(s + 4, t + 8) + interpolated)
}
assert.ok(lowest >= -maxDisplacement && highest <= maxDisplacement && lowest < -15 && highest > 15)
assert.ok(fine.stats().built > baseline.capacity)
assert.equal(fine.stats().bytes, baseline.bytes)

// Match the cuts in local-relief-profile.mjs. A quiet slope should
// still gain fine relief without matching the magnitude of the pass.
function profile(s, t, ds, dt) {
  const values = Array.from({ length: 81 }, (_, i) =>
    fine.offset(s / localStep + i * ds, t / localStep + i * dt),
  )
  return [Math.min(...values), Math.max(...values)]
}
const pass = profile(150016, 2688, 1, 0)
const hill = profile(145792, -120704, 0, 1)
assert.ok(pass[0] < -10 && pass[1] > 15)
assert.ok(hill[0] < -4 && hill[1] > 3 && hill[0] > pass[0] && hill[1] < pass[1])
assert.deepEqual(profile(13696, 8576, 1, 0), [0, 0])

for (const port of Object.values(ports)) {
  const box = [port.s - 2700, port.t - 2700, port.s + 2700, port.t + 2700]
  assert.equal(fine.ceiling(...box), ceiling(...box))
  for (let x = -2700; x <= 2700; x += 300)
    for (let y = -2300; y <= 2300; y += 200) unchanged(port.s + x, port.t + y)
}
for (const { site } of Object.values(outposts)) {
  assert.ok(safeSite(site, fine))
  for (let x = -800; x <= 800; x += 160)
    for (let y = -800; y <= 800; y += 160) unchanged(site.s + x, site.t + y)
}
for (const [s, t, skew, , start, end] of crossings) {
  for (let i = start - 140; i <= end + 140; i += 8)
    for (const w of [-30, 0, 30]) unchanged(s + skew * i + w, t + i)
}
for (const dest of [ports.seeburg, ports.valdora, ...Object.values(outposts).map((o) => o.site)]) {
  for (const leg of airway(ports.falkenau, dest).legs)
    for (let d = 0; d < leg.distance; d += 193)
      for (const w of [-250, 0, 250])
        unchanged(leg.start.s + d * leg.s - w * leg.t, leg.start.t + d * leg.t + w * leg.s)
}
for (let s = 0; s < 300000; s += 16) {
  unchanged(s, 0)
  unchanged(s, -512)
  unchanged(s, 512)
}
assert.equal(fine.ceiling(saddle.s - 80, saddle.t - 1100, saddle.s + 80, saddle.t + 750), 1792)
let banks = 0
for (let s = -10500; s <= 310000; s += 1043)
  for (let t = -17220; t <= 14080; t += 64) {
    const water = waterline(s, t)
    if (water <= 184) unchanged(s, t)
    if (water > 0 && water <= 184) banks++
  }
assert.ok(banks > 1200)
console.log(
  'Verified local relief, seams, reverse visits, cold reload, protected routes, shore and bounds.',
  fine.stats(),
)
