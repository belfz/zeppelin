import assert from 'node:assert/strict'
import * as T from 'three'
import { terrain } from './dispatch-fixture.mjs'
import { crossings } from '../src/passage/crossings.js'
import { clearMargin } from '../src/passage/field-edges.js'
import { shoreRocks } from '../src/passage/shore-rocks.js'
import { groundSurface } from '../src/passage/surface.js'

// Use the same survey, triangles and grain as the running terrain. Reserve
// a strip through the steep site to check that a settlement wins every tie.
const grain = new Uint8Array(512 * 512 * 4)
let seed = 375967
for (let i = 0; i < grain.length; i++) {
  seed ^= seed << 13
  seed ^= seed >>> 17
  seed ^= seed << 5
  grain[i] = seed & 255
}
const plots = { clear: (s, t, r) => Math.abs(s - 299396) > 8 + r }
const floor = groundSurface(terrain)
const group = new T.Group()
const uniforms = { grain: { value: { image: { data: grain } } } }
const move = shoreRocks(group, uniforms, terrain, plots)
const [blocks, shrubs] = group.children
const buffers = group.children.map((m) => m.geometry.attributes.site.data)
const texture = uniforms.rockMap.value
const frame = uniforms.rockFrame.value
assert.equal(texture.format, T.RGFormat)
assert.equal(texture.image.data.byteLength, 512 * 512 * 2)

// The angular and rounded profiles share a closed two-manifold. Every
// edge has a mate running in the opposite direction, including the foot.
const edges = new Set()
const index = blocks.geometry.index
for (let i = 0; i < index.count; i += 3) {
  for (let j = 0; j < 3; j++) {
    const a = index.getX(i + j),
      b = index.getX(i + ((j + 1) % 3))
    assert.notEqual(a, b)
    if (!edges.delete(b + ',' + a)) edges.add(a + ',' + b)
  }
}
assert.equal(edges.size, 0)

function sample(s, t, altitude) {
  move({ s, t, altitude })
  const instances = []
  for (const [i, m] of group.children.entries()) {
    const { attributes, instanceCount } = m.geometry
    assert.equal(attributes.site.data, buffers[i])
    assert.equal(m.visible, instanceCount > 0)
    assert.ok(instanceCount <= attributes.site.count)
    const { array, stride } = buffers[i]
    for (let n = 0; n < instanceCount; n++) {
      const row = array.slice(n * stride, (n + 1) * stride)
      const [x, y, z, id, c, k, a, b, h, , sheet, , skirt] = row
      assert.ok(row.every(Number.isFinite) && h > 0)
      assert.ok(Math.abs(c * c + k * k - 1) < 1e-6)
      const leaf = m === shrubs
      const radius = 1.19 * Math.max(a, b)
      assert.ok(clearMargin(terrain, x, z, radius, leaf ? 0 : -8))
      assert.ok(plots.clear(x, z, radius))
      assert.ok(Math.abs(y - floor.height(x, z)) < 0.0002)
      const d = terrain.waterline(x, z)
      assert.ok(d < 26 && d >= (leaf ? 3.5 : -2.7))
      if (!leaf) {
        // The coverage and peak land on the same geographic texel as
        // the stone, regardless of which side of chart zero it occupies.
        if (a > 1 && b > 0.76 && Math.max(Math.abs(x - frame.x), Math.abs(z - frame.y)) < 180) {
          const i = Math.round((x - frame.x) / 0.75 + 255.5),
            j = Math.round((z - frame.y) / 0.75 + 255.5)
          const at = 2 * (j * 512 + i)
          assert.ok(texture.image.data[at] > 165)
          assert.ok(texture.image.data[at + 1] >= Math.floor(h * 12))
        }
        // Check the actual lower rim, including per-stone deformation,
        // stays buried on each side of the discontinuous normal field.
        const { position, slab } = attributes
        const v = new T.Vector3(),
          w = new T.Vector3()
        for (let j = 0; j < position.count && position.getY(j) < 0; j++) {
          v.fromBufferAttribute(position, j).lerp(w.fromBufferAttribute(slab, j), sheet)
          const shape = 1 + 0.077 * Math.sin(id * 29.31 + v.x * 4.1 - v.z * 3.62)
          const p = x + shape * (v.x * a * c - v.z * b * k)
          const q = z + shape * (v.x * a * k + v.z * b * c)
          assert.ok(Math.hypot(p - x, q - z) < radius)
          assert.ok(y - skirt < floor.height(p, q))
        }
      }
      instances.push({ x, y, z, d, row, h, leaf })
    }
  }
  assert.equal(uniforms.rockMap.value, texture)
  assert.equal(frame.z, +(instances.length > 0))
  return instances
}

const sand = sample(2790, 2522, 486)
const steep = sample(299387, -10906, 826)
const active = steep.filter((p) => !p.leaf)
assert.ok(sand.length > 0 && active.length > sand.length * 2)
assert.ok(active.some((p) => p.d < 0) && active.some((p) => p.d > 10))
assert.ok(steep.some((p) => p.leaf) && Math.max(...active.map((p) => p.h)) > 2.2)
assert.ok(Math.max(...sand.map((p) => p.h)) < 1.6)

// A metre of travel across a 24 m refresh boundary must not move any
// of the resolved stones or change even one shadow texel in the overlap.
function overlap(x, z, dx) {
  const local = sample(x + dx, z + dx, 440)
    .filter((p) => Math.hypot(p.x - x, p.z - z) < 108)
    .map((p) => p.row)
  const rows = []
  const u = 256 + (x - frame.x) / 0.75,
    v = 256 + (z - frame.y) / 0.75
  for (let j = -64; j < 64; j++) {
    const offset = ((v + j) * 512 + u - 64) * 2
    rows.push(texture.image.data.slice(offset, offset + 256))
  }
  assert.ok(local.length > 0)
  assert.ok(rows.some((row) => row.some((p, i) => i % 2 && p > 6)))
  return { local, rows }
}
const common = overlap(-348, 10260, -0.5)
const version = texture.version
overlap(-348, 10260, -0.1)
assert.equal(texture.version, version)
assert.deepEqual(overlap(-348, 10260, 0.5), common)
assert.equal(sample(299387, -10906, 4600).length, 0)
assert.deepEqual(sample(299387, -10906, 826), steep)
assert.deepEqual(overlap(-348, 10260, -0.5), common)

// Isolate each 24 m station shift and fly back after a cold reset. At
// water height both contact and reflection reach their full footprint.
function crossStation(s, t, ds, dt) {
  function capture(offset) {
    const rows = sample(s + ds * offset, t + dt * offset, 804)
      .filter((p) => Math.hypot(p.x - s, p.y - 804, p.z - t) < (p.leaf ? 151 : 196))
      .map((p) => p.row)
    const u = 256 + (s - frame.x) / 0.75
    const v = 256 + (t - frame.y) / 0.75
    return { rows, centre: 512 * v + u, rg: texture.image.data.slice() }
  }
  const a = capture(-0.1)
  const b = capture(0.1)
  assert.ok(a.rows.length > 10)
  assert.deepEqual(b.rows, a.rows)
  assert.equal(a.centre - b.centre, 32 * (ds + 512 * dt))
  // Match texels by world position. Red contributes within 165 m, green
  // reaches 148 m plus a 31.4 m reflected ray. Include the filter taps.
  for (let j = -240; j < 240; j++) {
    for (let i = -240; i < 240; i++) {
      const k = 512 * j + i
      const u = 2 * (a.centre + k)
      const v = 2 * (b.centre + k)
      const d2 = 0.75 ** 2 * ((i + 0.5) ** 2 + (j + 0.5) ** 2)
      if (a.rg[u] !== b.rg[v]) assert.ok(d2 > 166.1 ** 2, 'Contact jumped')
      if (a.rg[u + 1] !== b.rg[v + 1]) assert.ok(d2 > 180.5 ** 2, 'Rock height jumped')
    }
  }
  assert.equal(sample(s, t, 4600).length, 0)
  assert.deepEqual(capture(-0.1), a)
}
crossStation(299388, -10896, 1, 0)
crossStation(299376, -10908, 0, -1)
crossStation(299772, -9456, -1, 0)
crossStation(299784, -9444, 0, 1)

// Each span's crossing reserve extends onto dry land and into the wash.
// A maritime exception must not weaken protections for fields and roads.
const wet = { waterline: () => -1 }
assert.ok(!clearMargin(wet, 7000, 2260))
assert.ok(clearMargin(wet, 7000, 2260, 5, -8))
for (const [x, z, k, , left, right] of crossings)
  for (const v of [left, 0, right]) {
    const p = x + k * v
    assert.ok(!clearMargin(wet, p + 46, z + v, 5, -8))
    for (const { x: s, z: t } of sample(p, z + v, terrain.elevation(p, z + v)))
      assert.ok(Math.abs(s - x - k * (t - z)) >= 55 || t - z < left - 35 || t - z > right + 35)
  }
console.log('Shore blocks and scrub', sand.length, steep.length, 'at open and steep shores')
