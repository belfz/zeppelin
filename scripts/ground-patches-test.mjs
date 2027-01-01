import assert from 'node:assert/strict'
import * as T from 'three'
import { groundPatches } from '../src/passage/ground-patches.js'
import { groundStep, maximumHeight } from '../src/passage/relief.js'
import { maxDisplacement } from '../src/passage/local-relief.js'
import './local-window-test.mjs'

const here = new T.Vector3()
const uniforms = { here: { value: here } }
const mesh = groundPatches(new T.ShaderMaterial({ uniforms }))
const geo = mesh.geometry
const all = uniforms.patches.value
const half = 16
const patchCount = all.length / 3
const tiles = Array.from({ length: patchCount }, (_, i) => all.slice(3 * i, 3 * i + 3))
assert.equal(groundStep, 3)
assert.equal(geo.instanceCount, 112)
assert.equal(geo.attributes.position.count, 33 * 33)
assert.equal(geo.index.count, 32 * 32 * 6)
assert.deepEqual([...geo.index.array.slice(0, 6)], [0, 33, 1, 1, 33, 34])

// The inner square and eight rings must cover every 3–768 m
// cell exactly once. Neighbouring edges still use the same coordinates.
for (let size = groundStep; size <= 768; size *= 2) {
  const cells = new Uint8Array(128 * 128)
  for (const [x, z, step] of tiles) {
    if (step !== size) continue
    for (let i = x - half; i < x + half; i++) {
      for (let j = z - half; j < z + half; j++) cells[(j + 64) * 128 + i + 64]++
    }
  }
  for (let i = -64; i < 64; i++) {
    for (let j = -64; j < 64; j++) {
      const gap = size > groundStep && Math.max(Math.abs(i + 0.5), Math.abs(j + 0.5)) < 32
      assert.equal(cells[(j + 64) * 128 + i + 64], gap ? 0 : 1)
    }
  }
}

// Test ship-relative rotation, offset cameras, zoom and asymmetric
// frusta. A discarded patch must be entirely beyond a common clip
// plane, even at the two extreme heights and opposite seam offsets.
const camera = new T.PerspectiveCamera(61, 1.6, 0.07, 1700)
const clip = new T.Matrix4(),
  p = new T.Vector4()
let fewest = patchCount,
  beyondFar = 0
for (let i = 0; i < 80; i++) {
  const heading = i * 0.47
  here.set(-19311.91 + i * 195.37, 329 + i * 34.77, -117500 + i * 1513.83)
  camera.position.set(380 * Math.cos(i), 31 - i, -145)
  camera.rotation.set(0.81 * Math.sin(i), heading, 0.22 * Math.sin(heading), 'YXZ')
  camera.zoom = i % 2 ? 7 : 1
  camera.setViewOffset(1440, 900, i % 3 ? -260 : 0, 0, 1440, 900)
  camera.updateMatrixWorld()
  mesh.rotation.y = -i * 0.19
  mesh.updateMatrixWorld()
  mesh.onBeforeRender(null, null, camera)
  const n = geo.instanceCount
  fewest = Math.min(n, fewest)
  const keep = new Set()
  const output = uniforms.patches.value
  for (let j = 0; j < n; j++) keep.add(output.slice(3 * j, 3 * j + 3).join())
  assert.equal(keep.size, n)
  clip
    .multiplyMatrices(camera.projectionMatrix, camera.matrixWorldInverse)
    .multiply(mesh.matrixWorld)
  for (const tile of tiles) {
    const [x, z, step] = tile
    const kept = keep.has(tile.join())
    if (kept && step === 768) beyondFar++
    let mask = 31
    for (const dx of [-half, half + 2])
      for (const dz of [-half, half + 2])
        for (const h of [-maxDisplacement, maximumHeight + maxDisplacement]) {
          p.set((dx - x) * step, h - here.y, (dz - z) * step, 1).applyMatrix4(clip)
          mask &=
            (p.x < -p.w) |
            ((p.x > p.w) << 1) |
            ((p.y < -p.w) << 2) |
            ((p.y > p.w) << 3) |
            ((p.z < -p.w) << 4)
        }
    if (!kept) assert.notEqual(mask, 0, 'A potentially visible patch was lost')
  }
  mesh.onAfterRender()
  assert.equal(geo.instanceCount, patchCount)
  assert.equal(uniforms.patches.value, all)
}
assert.ok(fewest < patchCount / 2)
assert.ok(beyondFar > 0)
// At cruise the new rings are below a level window. They should cost
// no triangles in that view. Look straight down to get them back even
// before leaving the same cached survey square.
const lowland = groundPatches(new T.ShaderMaterial({ uniforms: { here: { value: here } } }), {
  elevation: () => 1016,
})
const view = new T.PerspectiveCamera(54, 1.6, 0.07, 2500)
here.set(62, 2050, -63)
lowland.updateMatrixWorld()
function closeCount() {
  view.updateMatrixWorld()
  lowland.onBeforeRender(null, null, view)
  const patches = lowland.material.uniforms.patches.value
  let count = 0
  for (let i = 0; i < lowland.geometry.instanceCount; i++) if (patches[i * 3 + 2] < 12) count++
  lowland.onAfterRender()
  return count
}
assert.equal(closeCount(), 0)
view.rotation.x = -Math.PI / 2
assert.equal(closeCount(), 28)

// The S04 render shares the surface material and temporarily replaces
// its patch indices. The following main view must still fill its own slot.
const sight = groundPatches(mesh.material)
assert.equal(uniforms.patches.value, all)
const glass = new T.OrthographicCamera(-650, 650, 650, -650, 1, 2000)
here.set(135000, 1550, 0)
glass.rotation.x = -Math.PI / 2
glass.updateMatrixWorld()
sight.updateMatrixWorld()
sight.onBeforeRender(null, null, glass)
assert.ok(sight.geometry.instanceCount >= 16 && sight.geometry.instanceCount < patchCount)
sight.onAfterRender()
mesh.onBeforeRender(null, null, camera)
assert.notEqual(uniforms.patches.value, all)
mesh.onAfterRender()
assert.equal(uniforms.patches.value, all)
console.log('Verified nine terrain rings, S04 and conservative clipping across 80 camera changes.')
