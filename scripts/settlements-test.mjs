import assert from 'node:assert/strict'
import { Matrix3, Vector3 } from 'three'
import { OBB } from 'three/addons/math/OBB.js'
import { groundSurface } from '../src/passage/surface.js'
import { launchSites } from '../src/passage/fireworks.js'
import { railway, towpath } from '../src/passage/relief.js'
import { outposts } from '../src/passage/drop/outposts.js'
import { fieldEdge } from '../src/passage/field-edges.js'
import { ports } from '../src/passage/route.js'
import { terrain } from './dispatch-fixture.mjs'
import { landscape, bytes, settlementFixture } from './settlement-fixture.mjs'

const { batches, streets, squares, candidates } = landscape
const { height } = groundSurface(terrain)
const fresh = settlementFixture()
assert.equal(fresh.batches.length, batches.length)
assert.deepEqual(fresh.streets, streets)
assert.equal(new Set(batches.map(({ mesh }) => mesh.material)).size, 1)
assert.equal(new Set(batches.map(({ mesh }) => mesh.geometry)).size, 4)

// Reconstruct the accepted eaves in chart metres from the actual GPU buffers.
// Use a sweep and Three's OBB test independent of the planner's spatial hash.
const footprints = [],
  homes = []
function footprint(s, t, w, d, yaw, roof = false) {
  const c = Math.cos(yaw),
    k = Math.sin(yaw)
  const obb = new OBB(
    new Vector3(s, 0, t),
    new Vector3(w, 1, d),
    new Matrix3().set(c, 0, k, 0, 1, 0, -k, 0, c),
  )
  const r = Math.hypot(w, d)
  footprints.push({ s, t, r, obb, roof })
}
for (const [s, t, x, y, width] of streets) {
  footprint(
    (s + x) / 2,
    (t + y) / 2,
    (Math.hypot(x - s, y - t) + width) / 2,
    width / 2,
    Math.atan2(t - y, x - s),
  )
}
const fields = Object.values(outposts).map(({ site }) => site)
for (const [n, { origin, data, mesh }] of batches.entries()) {
  const again = fresh.batches[n]
  assert.equal(again.origin, origin)
  assert.deepEqual(again.data, data)
  assert.deepEqual(again.mesh.instanceColor.array, mesh.instanceColor.array)
  const kind = mesh.geometry.attributes.piece.getY(0)
  assert.equal(again.mesh.geometry.attributes.piece.getY(0), kind)
  for (let i = 0; i < data.length; i += 16) {
    const s = origin - data[i + 12],
      t = -data[i + 14],
      w = Math.hypot(data[i], data[i + 2]),
      h = data[i + 5],
      d = Math.hypot(data[i + 8], data[i + 10]),
      r = 0.56 * Math.hypot(w, d)
    footprint(s, t, 0.56 * w, 0.56 * d, Math.atan2(-data[i + 2], data[i]), true)
    const base = height(s, t)
    homes.push({ s, t, r, h, top: base + 1.116 * h })
    const nearCity = Math.abs(s - ports.falkenau.s) < 6800 && Math.abs(t - ports.falkenau.t) < 6000
    if (!nearCity && data[i + 13] < 1750)
      assert.ok(fieldEdge(bytes, s, t, r) >= 0, 'roof on cart track')
    if (nearCity)
      assert.ok(
        Math.abs(s - ports.falkenau.s) > 190 + r || Math.abs(t - ports.falkenau.t) > 3400 + r,
      )
    for (const port of [ports.valdora, ports.seeburg])
      assert.ok(Math.abs(port.s - s) > 900 + r || Math.abs(t) > 124 + r)
    for (const field of fields) assert.ok(Math.hypot(field.s - s, field.t - t) > field.radius + r)
    // Follow the entire downhill foundation and the uphill eave on the
    // same local triangle surface as a low flight, including rotated lots.
    for (const side of [-1, 1])
      for (let j = -4; j <= 4; j++) {
        const u = 0.49 * side,
          v = (0.49 * j) / 4
        for (const [x, z] of [
          [u, v],
          [v, u],
        ]) {
          const a = s + data[i] * x + data[i + 8] * z,
            b = t + data[i + 2] * x + data[i + 10] * z
          const rise = (height(a, b) - base) / h
          assert.ok(rise > -0.89 && rise < 0.5, 'foundation at ' + s + ',' + t + ' rise ' + rise)
          const bank = terrain.survey.waterline(a, b)
          assert.ok(bank > 26 && Math.abs(bank - railway) > 6 && Math.abs(bank - towpath) > 15)
        }
      }
  }
}
assert.ok(homes.length > 10000)

// Count every 650 m square on the chart's 25 m grid, including those
// straddling a sector boundary. Only allocate rows that have rooftops.
if (process.argv.includes('--density')) {
  const rows = new Map()
  const first = (position) => 25 * (Math.floor((position - 325) / 25) + 1)
  let peak = { count: 0 }
  for (const p of homes) {
    for (let s = first(p.s); s < p.s + 325; s += 25) {
      if (!rows.has(s)) rows.set(s, new Map())
      const row = rows.get(s)
      for (let t = first(p.t); t < p.t + 325; t += 25) {
        const count = (row.get(t) ?? 0) + 1
        row.set(t, count)
        if (count > peak.count) peak = { count, s, t }
      }
    }
  }
  console.log('Peak roofs in a 650 m square', peak)
}

footprints.sort((a, b) => a.s - a.r - (b.s - b.r))
for (const [i, p] of footprints.entries()) {
  for (let j = i + 1; j < footprints.length; j++) {
    const q = footprints[j]
    if (q.s - q.r > p.s + p.r) break
    if (!(p.roof || q.roof) || Math.abs(q.t - p.t) > p.r + q.r) continue
    assert.ok(!p.obb.intersectsOBB(q.obb), 'street or roof intersection near ' + p.s + ',' + p.t)
  }
  if (p.roof)
    for (const [x, z, r] of squares) {
      if (Math.abs(x - p.s) > r + p.r || Math.abs(z - p.t) > r + p.r) continue
      const centre = new Vector3(x, 0, z)
      assert.ok(p.obb.clampPoint(centre, new Vector3()).distanceTo(centre) > r)
    }
}

// The last 356 m of the 6.5 km display can reach the 192 m terrain
// ring. Coarse triangles can raise even a well-grounded house above
// its nominal survey height. Shell origins are two metres above ground.
const farSurface = [48, 96, 192].map((step) => groundSurface(terrain.survey, step).height)
const sites = launchSites(terrain.survey, candidates, batches)
const nearCapital = sites.filter(({ t }) => Math.abs(t - ports.falkenau.t) < 2000)
assert.ok(sites.length > 200)
assert.equal(nearCapital.length, 6)
for (const { s, t, large, ground, roofline } of sites) {
  const base = height(s, t)
  // The cathedral's tall spires and the hotel radio mast lie outside
  // even a full-size burst. They are separate landmark meshes.
  for (const [x, y] of [
    [150375, -120458],
    [151476, -119747],
  ])
    assert.ok(Math.hypot(s - x, t - y) > 141 + 55)
  for (const p of homes) {
    if (Math.abs(p.s - s) > 166 || Math.abs(p.t - t) > 166) continue
    const margin = Math.hypot(p.s - s, p.t - t) - p.r
    if (margin > 141) continue
    assert.ok(p.top < Math.min(base, ground) + roofline, 'falling sparks reach ' + p.s + ',' + p.t)
    for (const sample of farSurface)
      assert.ok(
        sample(p.s, p.t) + 1.116 * p.h < ground + 2 + roofline,
        'distant spark inside roof at ' + p.s + ',' + p.t,
      )
    // At roof height the tilted rocket has moved 15u² metres. The
    // trailing sparks extend another 4*sqrt(.5) in any direction.
    const u =
      (1.69 - Math.sqrt(1.69 ** 2 - (2.76 * Math.max(0, p.top - base)) / (large ? 184 : 135))) /
      1.38
    assert.ok(
      margin >= 5 && margin > 15 * u * u + Math.sqrt(8),
      'launch close to ' + p.s + ',' + p.t,
    )
  }
}
console.log(
  'Verified',
  homes.length,
  'repeatable buildings,',
  streets.length,
  'street segments and',
  sites.length,
  'New Year launches including',
  nearCapital.length,
  'in Falkenau.',
)
