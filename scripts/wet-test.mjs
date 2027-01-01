// Run from the repository root with node scripts/wet-test.mjs.
// Use the six 192 m shore-review windows, including alternate ring phases.
// Check whole triangles rather than pixel centres or rounded rise bytes.
import assert from 'node:assert/strict'
import { ShaderMaterial } from 'three'
import { shelfBand } from '../src/passage/shelf-window.js'
import { groundPatches, postMorph } from '../src/passage/ground-patches.js'
import { grid, groundStep } from '../src/passage/relief.js'
import { ramp } from '../src/passage/route.js'
import { terrain } from './dispatch-fixture.mjs'

const shores = [
  [2950, 2499],
  [-6900, 8730],
  [302400, -3529],
  [299800, -9411],
  [299375, -10875],
  [-350, 10225],
]
const offsets = [
  [0, 0],
  [64, -64],
  [123, 48],
  [189, 0],
  [195, 0],
  [-192, 192],
  [286, -48],
  [337, 0],
  [460, 0],
  [0, 0],
]
const surface = groundPatches(new ShaderMaterial(), terrain.survey)
const patches = surface.material.uniforms.patches.value
const positions = surface.geometry.attributes.position
const indices = surface.geometry.index.array
const { bank, waterline } = terrain
const span = groundStep

// All weights are nonnegative. At a moving vertex even the smallest
// contribution from a neighbouring bank texel counts as raised.
function positiveSample(x, z) {
  const x0 = Math.floor(x / span) * span
  const z0 = Math.floor(z / span) * span
  return (
    bank(x0, z0) ||
    (x > x0 && bank(x0 + span, z0)) ||
    (z > z0 && bank(x0, z0 + span)) ||
    (x > x0 && z > z0 && bank(x0 + span, z0 + span))
  )
}

// groundPost and the support of shorePost. Odd posts slide towards the
// lower even neighbour before the distance-dependent toe mask is applied.
function vertex(i, j, step, s, t) {
  const seam = ramp(
    postMorph.start,
    postMorph.end,
    Math.max(Math.abs(i - s / step), Math.abs(j - t / step)),
  )
  const x = step * (i - (i & 1) * seam)
  const z = step * (j - (j & 1) * seam)
  const edge = Math.max(Math.abs(x - s), Math.abs(z - t))
  const d = waterline(x, z)
  const raised =
    edge < shelfBand.limit &&
    (edge < shelfBand.blendEnd || d > shelfBand.toe) &&
    positiveSample(x, z)
  if (step > span && seam > 0) assert.ok(!raised, 'Shelf extends into the 6 to 12 m blend')
  return { x, z, d, raised, seam }
}

function cuts(a, b, origin) {
  const knot = origin + grid.step * Math.ceil((a - origin) / grid.step)
  return knot > a && knot < b ? [a, knot, b] : [a, b]
}

function clearance(a, b, c) {
  const x0 = Math.min(a.x, b.x, c.x),
    x1 = Math.max(a.x, b.x, c.x)
  const z0 = Math.min(a.z, b.z, c.z),
    z1 = Math.max(a.z, b.z, c.z)
  const xs = cuts(x0, x1, grid.s),
    zs = cuts(z0, z1, grid.t)
  // Split at survey knots. Bilinear patches attain a rectangle minimum
  // at a corner, which also bounds any part of the triangle inside it.
  if (xs.length > 2 || zs.length > 2) {
    let low = Infinity
    for (const x of xs) for (const z of zs) low = Math.min(low, waterline(x, z))
    return low
  }
  // In one survey cell the rectangle can include a wet corner outside
  // the triangle. Only the x*z term differs from barycentric interpolation.
  // Its error is bounded by |coefficient| * rangeX * rangeZ / 4 (covariance).
  const cross = waterline(x0, z0) + waterline(x1, z1) - waterline(x1, z0) - waterline(x0, z1)
  return Math.min(a.d, b.d, c.d) - Math.abs(cross) * 0.25
}

const minimum = { near: Infinity, blend: Infinity, outer: Infinity }
let tested = 0,
  far = 0
const posts = Array(positions.count)
for (const [x, z] of shores)
  for (const [dx, dz] of offsets) {
    const s = x + dx,
      t = z + dz
    for (let k = 0; k < patches.length; k += 3) {
      const step = patches[k + 2]
      if (step > 4 * span) continue
      const ix = Math.floor(s / step) + patches[k]
      const iz = Math.floor(t / step) + patches[k + 1]
      // Include a full neighbour outside the window plus odd-post travel.
      for (let n = 0; n < posts.length; n++) {
        const i = ix + positions.getX(n),
          j = iz + positions.getY(n)
        const reach = Math.max(Math.abs(i * step - x), Math.abs(j * step - z))
        posts[n] = reach <= 96 + 2 * step ? vertex(i, j, step, s, t) : null
      }
      for (let n = 0; n < indices.length; n += 3) {
        const a = posts[indices[n]],
          b = posts[indices[n + 1]],
          c = posts[indices[n + 2]]
        if (!a || !b || !c) continue
        if (step === 4 * span) far++
        if (!(a.raised || b.raised || c.raised)) continue
        assert.ok(step < 4 * span, 'Shelf still active on the 12 m ring')
        if ((a.x - c.x) * (b.z - c.z) === (b.x - c.x) * (a.z - c.z)) continue
        const ring = step > span ? 'outer' : a.seam || b.seam || c.seam ? 'blend' : 'near'
        const d = clearance(a, b, c)
        // Reserve shore-review's tolerance for sub-texel filtering.
        assert.ok(d > 0.34, `Dry margin ${d} m at ${a.x},${a.z} on ${ring} for focus ${s},${t}`)
        minimum[ring] = Math.min(minimum[ring], d)
        tested++
      }
    }
  }
assert.ok(far > 0 && Object.values(minimum).every(Number.isFinite))
console.log('Shore triangles checked', tested, 'minimum dry margins (m)', minimum)
