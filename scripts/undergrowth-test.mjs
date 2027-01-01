import assert from 'node:assert/strict'
import * as T from 'three'
import { terrain } from './dispatch-fixture.mjs'
import { crossings } from '../src/passage/crossings.js'
import { outposts } from '../src/passage/drop/outposts.js'
import lines from '../src/passage/farm-lines.json' with { type: 'json' }
import { clearMargin, edgeWeight, fieldEdge } from '../src/passage/field-edges.js'
import { margins } from '../src/passage/margins.js'
import { railway, towpath } from '../src/passage/relief.js'
import { ports } from '../src/passage/route.js'
import { groundSurface } from '../src/passage/surface.js'

// Follow the plot edges across negative wraps. Farm lanes stay clear
// even when they meet another hedge in the middle of a cell.
assert.equal(lines.length, 128)
for (const [a, b, c, d, lane] of lines) {
  const x = (a + c) / 2,
    y = (b + d) / 2
  const w = edgeWeight(x, y)
  assert.equal(w, lane ? -1 : 1)
  assert.equal(edgeWeight(x - 4096 * 8, y + 4096 * 3), w)
}
for (const { s, t } of Object.values(ports)) assert.ok(!clearMargin(terrain, s, t))
for (const { site } of Object.values(outposts)) assert.ok(!clearMargin(terrain, site.s, site.t))
for (const [x, z, k, , left, right] of crossings)
  for (const v of [left, 0, right]) assert.ok(!clearMargin(terrain, x + k * v + 46, z + v))

// One deliberately dense wood with a keepout for a lane and clearing.
const plots = {
  clear: (s, t, r) => Math.abs(s - 15330) > 9 + r && Math.hypot(s - 15362, t + 830) > 17 + r,
  wood: (s) => +(s > 15100 && s < 15600),
}
const bytes = new Uint8Array(512 * 512 * 4)
let seed = 375967
for (let i = 0; i < bytes.length; i++) {
  seed ^= seed << 13
  seed ^= seed >>> 17
  seed ^= seed << 5
  bytes[i] = seed & 255
}
function stand() {
  const group = new T.Group()
  const update = margins(group, { grain: { value: { image: { data: bytes } } } }, terrain, plots)
  const banks = group.getObjectByName('Field margins').geometry
  const cover = group.children.filter((m) => m.geometry.attributes.site)
  const shade = cover.find((m) => m.material.transparent)
  const kits = cover.filter((m) => m !== shade)
  assert.equal(kits.length, 3)
  const buffers = cover.map((m) => m.geometry.attributes.site)
  return (s, t, altitude, inspect) => {
    update({ s, t, altitude })
    for (let i = 0; i < cover.length; i++) {
      const geo = cover[i].geometry
      assert.equal(geo.attributes.site, buffers[i])
      assert.ok(geo.instanceCount <= buffers[i].count)
      assert.equal(cover[i].visible, geo.instanceCount > 0)
    }
    const rows = new Map()
    for (const { geometry: g, name } of kits) {
      const { site, soil } = g.attributes
      for (let i = 0; i < g.instanceCount; i++) {
        const [u, h, v, id] = site.array.subarray(i * 4, i * 4 + 4)
        const [dx, dz, rise, size] = soil.array.subarray(i * 4, i * 4 + 4)
        rows.set(u + ',' + v, [u, h, v, id, dx, dz, rise, size, name])
      }
    }
    assert.equal(rows.size, shade.geometry.instanceCount)
    const { patchSite, grade } = banks.attributes
    for (let i = 0; i < banks.instanceCount; i++) {
      const u = patchSite.getX(i),
        v = patchSite.getZ(i),
        h = patchSite.getY(i)
      if (grade.getZ(i) > 0.5) inspect?.(banks.attributes, i)
      assert.ok(plots.clear(u, v, 6) && fieldEdge(bytes, u, v, 6) >= 0)
      for (const x of [-6, 6])
        for (const z of [-6, 6]) {
          const y = h + grade.getX(i) * x + grade.getY(i) * z
          assert.ok(Math.abs(y - terrain.elevation(u + x, v + z)) < 0.056)
        }
    }
    return rows
  }
}

const floor = groundSurface(terrain)
const kinds = new Set()
function check(rows) {
  for (const [x, h, z, , dx, dz, r, , name] of rows.values()) {
    kinds.add(name)
    assert.ok(plots.clear(x, z, 1) && r > 0 && r < 0.875)
    for (let j = 0; j < 8; j++) {
      const u = r * Math.cos((j * Math.PI) / 4),
        v = r * Math.sin((j * Math.PI) / 4)
      const water = terrain.waterline(x + u, z + v)
      assert.ok(water > 0 && Math.abs(railway - water) > 6 && Math.abs(towpath - water) > 15)
      assert.ok(Math.abs(floor.height(x + u, z + v) - (h + dx * u + dz * v)) < 0.001)
    }
  }
}

const move = stand()
const wood = [15347.999, -826, 510]
const first = move(...wood)
check(first)
const next = move(15348.001, -826, 510)
for (const [key, row] of first) {
  const [x, h, z] = row
  if (Math.hypot(x - 15348, z + 826, h - 510) < 84) assert.deepEqual(next.get(key), row)
}
const alpine = move(154700, 2400, 1988)
check(alpine)
const meadow = move(17710, 1800, 462)
check(meadow)
assert.equal(kinds.size, 3)
assert.equal(move(...wood.slice(0, 2), 2200).size, 0)
move(15310, -826, 510)
assert.deepEqual(move(...wood), first)
assert.deepEqual(stand()(...wood), first)

const beaches = new Set()

// Recreate the drawn plant footprint using the uploaded Float32 values.
// The tallest shelf can lie inside an otherwise level set of corners.
function checkBeach({ position, patchSite, grade }, i) {
  const s = patchSite.getX(i),
    t = patchSite.getZ(i)
  if (beaches.has(s + ',' + t)) return
  beaches.add(s + ',' + t)
  const phase = patchSite.getW(i) * 40,
    c = Math.cos(phase),
    k = Math.sin(phase)
  const width = 0.86 + 1.16 * ((phase * 0.1) % 1),
    scale = 0.67 + 1.29 * ((phase * 0.3) % 1)
  for (let j = 0; j < position.count; j++) {
    if (position.getY(j) >= 0) continue
    const a = position.getX(j),
      b = position.getZ(j)
    for (const grow of [1, 0.5, 0.1]) {
      const x = -grow * width * (a * c - b * k),
        z = -grow * width * (a * k + b * c)
      const foot =
        patchSite.getY(i) + grade.getX(i) * x + grade.getY(i) * z + position.getY(j) * scale
      assert.ok(foot < floor.height(s + x, t + z), 'Floating shore roots at ' + [s, t, j, grow])
    }
  }
}

// The first Valdora site had grass suspended 31 cm above an outcrop.
// Keep the lower, well-supported clumps on both shores.
for (const [s, t] of [
  [299685.57, -10740.33],
  [299800, -9411],
  [2790, 2522],
  [-6900, 8730],
])
  move(s, t, floor.height(s, t) + 3, checkBeach)
assert.ok(beaches.size > 10)
console.log(
  'Verified undergrowth across the stand, meadow and rock face, including',
  first.size + alpine.size + meadow.size,
  'root discs, a sector shift, a cold reload and',
  beaches.size,
  'beach clumps.',
)
