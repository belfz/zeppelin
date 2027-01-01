import assert from 'node:assert/strict'
import * as T from 'three'
import { terrain } from './dispatch-fixture.mjs'
import { corridorInk, corridorVertex, riverLines } from '../src/passage/corridors.js'
import { gateCentre, pitch } from '../src/passage/roadbed.js'

// Count the opaque indexed submissions eligible for a downward view.
// The instanced geometry and its frustum bounds are the game's own.
// No renderer, graphics device, draw-call mocks or wall clock required.
const camera = new T.OrthographicCamera(-120, 120, 120, -120, 0.1, 400)
camera.up.set(0, 0, -1)
camera.lookAt(0, -1, 0)
camera.updateMatrixWorld()
const frustum = new T.Frustum().setFromProjectionMatrix(
  new T.Matrix4().multiplyMatrices(camera.projectionMatrix, camera.matrixWorldInverse),
)

// Read the actual indexed top faces. Each slot spans two triangles.
// Short sections at a join can contain only a piece of a sleeper.
function slots(geometry) {
  const { face, position } = geometry.attributes
  const tops = new Map()
  for (const i of geometry.index.array) {
    if (face.getX(i) !== 5) continue
    const u = position.getZ(i)
    const k = Math.floor(u)
    if (!tops.has(k)) tops.set(k, [])
    tops.get(k).push(u)
  }
  return [...tops.values()].map((z) => {
    assert.equal(z.length, 6)
    return [Math.min(...z), Math.max(...z)]
  })
}

function checkSleepers(rows, tops) {
  // Independent reference: intersect every physical timber with the
  // open interval between the two chart stations. Compare to the five
  // vertex slots after the starting phase and joint clipping are applied.
  const half = 0.129 / pitch
  for (let i = 0; i < rows.length; i += 16) {
    const from = rows[i + 3],
      to = rows[i + 7]
    assert.ok(to > from)
    const base = Math.floor(from + 0.5 - half)
    let pieces = 0
    for (let n = Math.floor(from); n <= Math.floor(to); n++) {
      const lo = Math.max(from, n + 0.5 - half)
      const hi = Math.min(to, n + 0.5 + half)
      if (hi - lo < 1e-6) continue
      const top = tops[pieces++]
      assert.ok(top, 'missing sleeper slot')
      assert.ok(Math.abs(Math.max(from, base + top[0]) - lo) < 1e-6)
      assert.ok(Math.abs(Math.min(to, base + top[1]) - hi) < 1e-6)
    }
  }
}

function mount() {
  const root = new T.Group()
  const common = {}
  const update = riverLines(root, common, corridorVertex, corridorInk, terrain)
  const [rail, road] = root.children
  assert.equal(rail.material, road.material)
  const top = slots(rail.geometry)
  const resources = () => [
    common.railJoints.value,
    ...root.children.flatMap((m) => {
      const g = m.geometry
      return [
        m,
        m.material,
        g,
        g.boundingSphere,
        g.index.array,
        g.attributes.position.array,
        g.attributes.face.array,
        g.attributes.firstPost.data,
        g.attributes.firstPost.array,
      ]
    }),
  ]
  const first = resources()
  return (here) => {
    update(here)
    root.updateMatrixWorld()
    const live = resources()
    assert.equal(live.length, first.length)
    for (const [i, entry] of first.entries()) assert.equal(entry, live[i])
    const draws = []
    for (const mesh of root.children) {
      if (!mesh.visible || !mesh.material.visible || !frustum.intersectsObject(mesh)) continue
      const g = mesh.geometry
      assert.ok(g.isInstancedBufferGeometry && g.instanceCount > 0)
      assert.ok(!g.groups.length && !mesh.material.transparent)
      assert.ok(g.drawRange.start === 0 && g.drawRange.count >= g.index.count)
      const buffer = g.attributes.firstPost.data
      assert.ok(g.instanceCount < buffer.count)
      const rows = buffer.array.slice(0, g.instanceCount * buffer.stride)
      assert.deepEqual(buffer.updateRanges, [{ start: 0, count: rows.length }])
      if (mesh === rail) checkSleepers(rows, top)
      draws.push({
        name: mesh.name,
        triangles: (g.instanceCount * g.index.count) / 3,
        bounds: g.boundingSphere.clone(),
        rows,
        indices: g.index.array.slice(),
        faces: g.attributes.face.array.slice(),
        positions: g.attributes.position.array.slice(),
      })
    }
    return draws
  }
}

// Cross each 64 m station boundary by 2 cm, including both masonry
// detours, Valdora's gate and the far shore where precision is lowest.
// Every in-range section must survive while the outer counts can change.
const run = mount()
const visits = []
for (const [s, t, axis, expected] of [
  [37088, 2183, 's', 2],
  [300000 - gateCentre(288), -288, 't', 1],
  [184032, 247, 's', 2],
  [300000, -9650, 's', 2],
]) {
  const altitude = terrain.elevation(s, t) + 37
  const near = (delta) =>
    axis === 't' ? { s, t: t + delta, altitude } : { s: s + delta, t, altitude }
  const active = (draws) =>
    draws.map(({ rows }) => {
      const local = []
      for (let i = 0; i < rows.length; i += 16)
        if (Math.hypot(s - rows[i], altitude - rows[i + 1], t - rows[i + 2]) <= 214)
          local.push(...rows.subarray(i, i + 16))
      assert.ok(local.length > 50 * 16)
      return local
    })
  const here = near(-0.01)
  const before = run(here)
  assert.equal(before.length, expected)
  const after = run(near(0.01))
  assert.deepEqual(active(after), active(before))
  visits.push({ here, before })
}
// At the east end the absolute chart step in float32 is 31.25 mm.
// Check the indexed head and transverse scale in the uploaded geometry.
// The render check covers the precision of the observer-relative projection.
const [rail] = run({ s: 300032, t: -9650, altitude: 837 })
const head = new Set()
for (const i of rail.indices) {
  const x = rail.positions[i * 3]
  if (rail.faces[i] === 1 && x > 0) head.add(x)
}
assert.equal(head.size, 2)
const [left, right] = [...head]
for (let i = 0; i < rail.rows.length; i += 16) {
  for (const post of [i, i + 4]) {
    const scale = Math.hypot(rail.rows[post + 8], rail.rows[post + 9])
    assert.ok(Math.abs(Math.abs(right - left) * scale - 0.128) < 0.00001)
  }
}

assert.deepEqual(run({ s: 0, t: 0, altitude: 4000 }), [])
for (const { here, before } of visits.reverse()) {
  assert.deepEqual(run(here), before)
  assert.deepEqual(mount()(here), before)
}
