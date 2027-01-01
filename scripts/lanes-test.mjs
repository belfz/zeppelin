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
