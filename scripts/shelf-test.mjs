import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { gunzipSync } from 'node:zlib'
import { groundStep, grid, alpineRelief } from '../src/passage/relief.js'
import { bankWindow } from '../src/passage/shelf-window.js'
import { bankScarp, shelfEnd, shelfLimit } from '../src/passage/shore-rise.js'
import { crossings } from '../src/passage/crossings.js'
import { groundSurface } from '../src/passage/surface.js'
import { ports } from '../src/passage/route.js'
import { outposts } from '../src/passage/drop/outposts.js'
import { terrain } from './dispatch-fixture.mjs'

const bytes = gunzipSync(readFileSync('public/relief.bin'))
const next = alpineRelief(bytes)
const mesh = groundSurface(terrain)
const unraised = groundSurface({ ...terrain, elevation: terrain.inlandElevation })
const { width, height, step } = grid
// Bound the water distance reached by an edge, including the cell
// diagonal. A bilinear patch attains its largest derivatives at a corner.
let gradient = 0,
  rectangles = 0
for (let j = 0; j < height - 1; j++) {
  for (let i = 0; i < width - 1; i++) {
    const k = 2 * (j * width + i) + 1
    const a = bytes[k],
      b = bytes[k + 2],
      c = bytes[k + width * 2],
      d = bytes[k + width * 2 + 2]
    if (Math.min(a, b, c, d) > 136 || Math.max(a, b, c, d) < 128) continue
    gradient = Math.max(
      gradient,
      (6 / step) *
        Math.hypot(
          Math.max(Math.abs(a - b), Math.abs(c - d)),
          Math.max(Math.abs(a - c), Math.abs(b - d)),
        ),
    )
    rectangles++
  }
}
assert.ok(rectangles > 1000 && gradient * Math.SQRT2 * groundStep < 7.5)
const points = [
  [2950, 2499],
  [-6900, 8730],
  [302400, -3529],
  [299800, -9411],
  [299375, -10875],
  [-350, 10225],
  [299387, -10906],
  [-337, 10250],
]
const u = {}
const follow = bankWindow(terrain, u)
const storage = u.bankMap.value.image.data
assert.equal(storage.byteLength, 64 * 1024)
const chart = (m, s, t) => {
  const { width, data } = m.value.image
  return data[((t / groundStep) & (width - 1)) * width + ((s / groundStep) & (width - 1))]
}
let raised = 0,
  wet = 0,
  checks = 0,
  high = 0,
  gentle = 0,
  rock = 0
for (const [x, z] of points) {
  const origin = { s: x, t: z }
  follow(origin)
  assert.equal(u.bankActive.value, true)
  assert.equal(u.bankMap.value.image.data, storage)
  for (let s = groundStep * Math.floor(x / groundStep) - 138; s <= x + 138; s += groundStep)
    for (let t = groundStep * Math.floor(z / groundStep) - 138; t <= z + 138; t += groundStep) {
      const d = terrain.waterline(s, t)
      const n = chart(u.bankMap, s, t)
      assert.equal(n, next.bank(s, t))
      assert.equal(n, terrain.bank(s, t))
      assert.ok(n >= 0 && n <= 255)
      assert.equal(mesh.height(s, t), unraised.height(s, t) + n / 64)
      if (n) {
        const slope = bankScarp(terrain.survey, s, t)
        if (slope < 0.08) gentle = Math.max(gentle, n)
        if (slope > 0.75) rock = Math.max(rock, n)
        assert.ok(d > 7.5 && d < shelfEnd)
        assert.ok(mesh.height(s, t) <= terrain.ceiling(s, t, s + 1, t + 1))
        assert.ok(mesh.height(s, t) <= mesh.nearby(s + 88, t - 32))
        high = Math.max(high, n)
        raised++
      }
      if (d < 6) {
        const a = s + 0.65,
          b = t + 1.75
        if (terrain.waterline(a, b) <= 0) {
          assert.equal(mesh.height(a, b), unraised.height(a, b))
          wet++
        }
      }
      checks++
    }
  const version = u.bankMap.value.version
  follow(origin)
  assert.equal(u.bankMap.value.version, version)
}
assert.ok(
  raised > 4000 && wet > 10000 && high / 64 <= shelfLimit && rock > 2 * 64 && gentle < 1.5 * 64,
)
// Tree and building centres are at least 34 chart metres inland.
assert.ok(shelfEnd + gradient * Math.SQRT2 * groundStep < 34)
for (const [x, z] of [
  [86607.9719, 663.5564],
  [15183.9978, 4232.6616],
]) {
  assert.ok(terrain.waterline(x, z) > 34)
  assert.equal(mesh.height(x, z), unraised.height(x, z))
}

const waterless = { s: 150000, t: 14500 }
follow(waterless)
assert.equal(u.bankActive.value, false)
// The torus can return to the same chart addresses following an inland
// flight. Jump across the entire map, return and check every central post.
for (const [s, t] of [points.at(-1), points[0], points.at(-1), points[0]]) {
  follow({ s, t })
  assert.equal(u.bankActive.value, true)
  for (let i = -44; i <= 44; i++)
    for (let j = -44; j <= 44; j++) {
      const x = 3 * (Math.floor(s / 3) + i),
        z = 3 * (Math.floor(t / 3) + j)
      assert.equal(chart(u.bankMap, x, z), terrain.bank(x, z))
    }
}
for (const [s, t, skew, , start, end] of crossings) {
  for (let d = start - 12; d <= end + 12; d += 3)
    for (let w = -16; w <= 16; w += 3) assert.equal(terrain.bank(s + skew * d + w, t + d), 0)
}
for (const { s, t, radius = 720 } of [
  ...Object.values(ports),
  ...Object.values(outposts).map((o) => o.site),
]) {
  for (let x = -radius; x <= radius; x += 6)
    for (let y = -radius; y <= radius; y += 6)
      if (x * x + y * y <= radius * radius) assert.equal(terrain.bank(s + x, t + y), 0)
}
console.log(
  'Verified',
  rectangles,
  'shoreline cells,',
  checks,
  'shelf posts,',
  wet,
  'unchanged water samples,',
  raised,
  'raised posts. Gentle/rocky peaks',
  gentle / 64,
  rock / 64,
  'm.',
)
