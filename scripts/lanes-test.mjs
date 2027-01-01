import assert from 'node:assert/strict'
import { landscape } from './settlement-fixture.mjs'

const renderer = { info: {} }
const { plots, candidates } = landscape
const update = plots.finish(renderer)
const lookup = plots.uniforms.villageIndex.value
const lots = plots.uniforms.villageLots.value
const { data, width: n, depth } = lots.image
assert.ok(depth > 1 && depth < 128)
assert.equal(lookup.image.width, 64)

// Walk the real page table. The texture layer is temporary, only the
// chart key and ink should survive a trip around the entire region.
function cells() {
  const pages = new Map()
  for (const [i, slot] of lookup.image.data.entries()) {
    if (!slot) continue
    assert.ok(slot <= depth)
    pages.set(i, data.subarray((slot - 1) * n * n * 4, slot * n * n * 4))
  }
  return pages
}

const home = { s: 36500, t: -720 }
update(home)
lots.clearLayerUpdates()
const first = new Map([...cells()].map(([id, page]) => [id, page.slice()]))
assert.ok(first.size > 8)
const version = lots.version
update({ s: home.s + 0.5, t: home.t - 3 })
assert.equal(lots.version, version)
assert.equal(lots.layerUpdates.size, 0)

// Sample the rendered distance field along actual connectors whose
// midpoints lack a frontage. Only the inhabited ends remain on a cliff.
function paved(s, t) {
  const x = Math.floor(s / 192)
  const y = Math.floor(t / 192)
  const slot = lookup.image.data[(x & 63) + 64 * (y & 63)]
  if (!slot) return false
  const i = 1 + Math.floor((s / 192 - x) * (n - 2))
  const j = 1 + Math.floor((t / 192 - y) * (n - 2))
  return data[4 * (((slot - 1) * n + j) * n + i)] > 127
}
for (const path of [
  [
    [100097, 1919],
    [100144, 1929],
  ],
  [
    [90284, -2703],
    [90255, -2748],
    [90301, -2718],
  ],
  [
    [98706, 1990],
    [98649, 1984],
    [98590, 1978],
    [98532, 1971],
  ],
  [
    [152946, 1785],
    [152994, 1788],
  ],
  [
    [182447, -693],
    [182395, -687],
    [182335, -688],
  ],
  [
    [302989, -12074],
    [302941, -12058],
  ],
]) {
  const [[s, t]] = path
  update({ s, t })
  for (let i = 1; i < path.length; i++) {
    const [x, y] = path[i - 1],
      [a, b] = path[i]
    for (let j = 0; j <= 32; j++) {
      assert.ok(paved(x + ((a - x) * j) / 32, y + ((b - y) * j) / 32), 'gap near ' + x + ',' + y)
    }
  }
}
update({ s: 94726, t: 3057 })
assert.ok(!paved(94726, 3057), 'do not extend a lane down a 47% slope')

let seams = 0
for (const site of candidates) {
  update(site)
  const pages = cells()
  assert.equal(new Set([...pages.values()].map((q) => q.byteOffset)).size, pages.size)
  // Two border texels straddle each page seam. Compare roads, lamp pools
  // and garden colours byte for byte, including negative chart addresses.
  const pixel = (p, i, j) => p[i + j * n]
  for (const [id, page] of pages) {
    const east = pages.get((id & ~63) | ((id + 1) & 63))
    const south = pages.get((id + 64) & 4095)
    const here = new Uint32Array(page.buffer, page.byteOffset, n * n)
    for (const side of [east, south]) {
      if (!side) continue
      const next = new Uint32Array(side.buffer, side.byteOffset, n * n)
      for (let j = 0; j < n; j++)
        for (let k = 0; k < 2; k++) {
          if (side === east) assert.equal(pixel(here, n - 2 + k, j), pixel(next, k, j))
          else assert.equal(pixel(here, j, n - 2 + k), pixel(next, j, k))
        }
      seams++
    }
  }
  lots.clearLayerUpdates()
}
assert.ok(seams > 100)
update(home)
assert.deepEqual(cells(), first)
assert.ok(lots.layerUpdates.size > 0)
const uploaded = lots.version
renderer.info = {}
update(home)
assert.equal(lots.version, uploaded + 1)
assert.equal(lots.layerUpdates.size, 0, 'on context restore submit all resident pages')
assert.deepEqual(cells(), first)
console.log(
  'Verified',
  depth,
  'resident village slots,',
  seams,
  'shared edges, eviction and context restoration.',
)
