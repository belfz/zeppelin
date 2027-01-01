import { grid, railway, towpath } from './relief.js'
import { outposts } from './drop/outposts.js'
import { crossings } from './crossings.js'
import lines from './farm-lines.json' with { type: 'json' }
import { grain } from './hedgerows.js'
import { ports, ramp } from './route.js'

// Index the 128 hedges and farm lanes, including sections across a tile
// edge. A query visits only those passing within 24 m of its 128 m bin.
const bins = Array.from({ length: 32 * 32 }, () => [])
const index = (x, y) => (x & 31) + (y & 31) * 32
for (const [a, b, c, d, lane] of lines) {
  const x = c - a,
    y = d - b
  const inv = 1 / (x * x + y * y)
  for (let i = Math.floor((Math.min(a, c) - 24) / 128); i * 128 <= Math.max(a, c) + 24; i++) {
    for (let j = Math.floor((Math.min(b, d) - 24) / 128); j * 128 <= Math.max(b, d) + 24; j++) {
      bins[index(i, j)].push({ a: a - i * 128, b: b - j * 128, x, y, inv, lane })
    }
  }
}

export function edgeWeight(u, v, radius = 1) {
  const i = Math.floor(u / 128),
    j = Math.floor(v / 128)
  let weight = 0
  for (const edge of bins[index(i, j)]) {
    const x = u - i * 128 - edge.a,
      y = v - j * 128 - edge.b
    const along = Math.max(0, Math.min(1, (x * edge.x + y * edge.y) * edge.inv))
    const d = (x - along * edge.x) ** 2 + (y - along * edge.y) ** 2
    if (edge.lane && d < (7 + radius) ** 2) return -1
    weight = Math.max(weight, 1 - ramp(4 ** 2, 24 ** 2, d))
  }
  return weight
}

// Match the terrain shader's two large bends. The fine warp moves the
// edge at most 1.5 m, well inside the reserve on either side of a lane.
// The orchard sampler and WebP flip Y between map and image coordinates.
export function fieldEdge(bytes, s, t, radius = 1) {
  const a = grain(bytes, s, t, 1340, 0)
  const b = grain(bytes, s, t, 1340, 1)
  const x = s + 270 * a,
    y = t + 270 * b
  const u = s * 0.96 + t * 0.28 + a * 391 + grain(bytes, x, y, 240, 1) * 39
  const v = t * 0.96 - s * 0.28 + b * 391 + grain(bytes, x, y, 240, 2) * 39
  return edgeWeight(u, -v, radius)
}

const fields = Object.values(outposts).map((job) => job.site)
const centres = Object.values(ports)

function keepClear(s, t) {
  for (const port of centres) {
    const x = Math.abs(s - port.s),
      y = Math.abs(t - port.t)
    if (x < 730 && y < 780) return false
    if (port === ports.falkenau ? x < 198 && y < 3410 : x < 950 && y < 132) return false
  }
  for (const site of fields)
    if ((s - site.s) ** 2 + (t - site.t) ** 2 < (site.radius + 17) ** 2) return false
  for (const [x, z, k, , left, right] of crossings) {
    const v = t - z
    if (v > left - 35 && v < right + 35 && Math.abs(s - x - k * v) < 55) return false
  }
  return true
}

// Test the whole cluster footprint. Bilinear extrema are at the corners
// of each patch, including any survey rows or columns inside the square.
// Only shoreline rock can request a shallow negative wet-side bound.
export function clearMargin(relief, s, t, r = 6, minimum = 0) {
  return keepClear(s, t) && clearBank(relief, s, t, r, minimum)
}

// Buildings can be closer to a town's mast than the wild bank cover.
// Both use the same wet edge and protected railway and towpath widths.
export function clearBank(relief, s, t, r, minimum) {
  const x = s - r,
    y = t - r
  const u = grid.s + Math.ceil((x - grid.s) / grid.step) * grid.step
  const v = grid.t + Math.ceil((y - grid.t) / grid.step) * grid.step
  let low = Infinity,
    high = -Infinity
  function row(b) {
    const left = relief.waterline(x, b),
      right = relief.waterline(s + r, b)
    const mid = u < s + r ? relief.waterline(u, b) : left
    low = Math.min(low, left, right, mid)
    high = Math.max(high, left, right, mid)
  }
  row(y)
  row(t + r)
  if (v < t + r) row(v)
  return (
    low > minimum &&
    (high < railway - 6 || low > railway + 6) &&
    (high < towpath - 15 || low > towpath + 15)
  )
}
