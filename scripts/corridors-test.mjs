import assert from 'node:assert/strict'
import * as T from 'three'
import { terrain } from './dispatch-fixture.mjs'
import { footing } from '../src/passage/bridge.js'
import { riverLines } from '../src/passage/corridors.js'
import { crossings } from '../src/passage/crossings.js'
import { grid, railway, towpath } from '../src/passage/relief.js'
import {
  bankShift,
  besideCustomsRoad,
  block,
  clearance,
  extent,
  gate,
  gateCentre,
  gateEnd,
  pitch,
  roadSurvey,
} from '../src/passage/roadbed.js'
import { ports } from '../src/passage/route.js'
import { groundSurface } from '../src/passage/surface.js'

const detours = []
const trace = roadSurvey(terrain, detours)
const { height } = groundSurface(terrain)
const { waterline } = terrain
const station = (x) => Math.round(x / block) * block
const tag = (p) => [p.s.toFixed(5), p.t.toFixed(5)].join()
function sample(a, b, u, w = 0) {
  const at = (key) => a[key] + u * (b[key] - a[key])
  return { s: at('s') + w * at('nx'), t: at('t') + w * at('ny'), h: at('h') + w * at('tilt') }
}

// Include a nearly horizontal reach, a bend, both signs of the cross-track
// coordinate and the far end of the map where float precision is worst.
for (const [x, y] of [
  [36181, 2001],
  [2620, 2488],
  [36812, 1790],
  [37113, 2166],
  [183718, -141],
  [184018, 248],
  [299745, -9446],
]) {
  const s = station(x),
    t = station(y),
    ends = new Map()
  trace(s, t, (a, b, along) => {
    assert.ok(Math.hypot(a.s - b.s, a.t - b.t) < 3.5)
    for (const p of [a, b]) {
      assert.equal(p.h, height(p.s, p.t))
      assert.ok(Math.abs(Math.hypot(p.nx, p.ny) - 1) < 1e-8)
      const key = tag(p),
        u = along ? along(p.s, p.t) : 0
      if (ends.has(key)) {
        // Adjacent chart cells can re-number their sleepers. The phase
        // must agree and the same two rail tops must meet at the joint.
        const first = ends.get(key)
        const d = first.u - u
        assert.ok(Math.abs(d - Math.round(d)) < 0.001)
        assert.deepEqual(first.p, p)
        ends.delete(key)
      } else ends.set(key, { p, u })
    }
    for (const w of [-3.57, -1.012, 0, 1.012, 3.57]) {
      const { s, t, h } = sample(a, b, 0.5, w)
      const bank = waterline(s, t)
      assert.ok(bank > 49)
      if (!w) assert.ok(Math.abs(bank - (along ? railway + bankShift(s, t) : towpath)) < 0.1)
      // Outside the crossing's own clearing, the whole raised profile
      // must fit in the reserved verge used by the planting survey.
      if (
        along &&
        Math.abs(w) > 3 &&
        crossings.every(([x, z, k]) => Math.abs(s - x - k * (t - z)) > 46)
      )
        assert.ok(Math.abs(bank - railway) < 6)
      // The skirt extends 41 cm below this tangent plane, the crown
      // rises 20-41 cm. Edges should stay buried and the centre exposed.
      assert.ok(Math.abs(height(s, t) - h) < 0.18)
    }
  })
  assert.equal(ends.size, 4)
  for (const { p } of ends.values())
    assert.ok(Math.max(Math.abs(p.s - s), Math.abs(p.t - t)) > extent - 0.001)
}

// Take a section directly under every crossing, including the two
// masonry piers over the original straight alignment. Project a full 8 m
// cut including both shoulders against each pier and both cutwaters.
for (const [x, z, k, deck, left, right] of crossings) {
  const scale = Math.hypot(k, 1),
    base = left * scale - 36,
    length = (right - left) * scale + 72
  const bays = Math.ceil(length / 55),
    step = length / bays
  const half = k > 0 ? footing.stone : footing.steel
  let checked = 0
  for (let i = 0; i < bays; i += k > 0 ? 1 : 2) {
    const v = (base + i * step) / scale,
      s = x + k * v,
      t = z + v
    const bank = waterline(s, t)
    if (Math.min(Math.abs(bank - railway), Math.abs(bank - towpath)) > 31) continue
    trace(station(s), station(t), (a, b) => {
      if (Math.hypot(a.s - s, a.t - t) > 36) return
      assert.ok(deck - a.h > 30)
      assert.ok(Math.min(a.t - z - left, right - a.t + z) > 160)
      for (const u of [0, 0.5, 1])
        for (let w = -4; w <= 4; w += 0.5) {
          const p = sample(a, b, u, w)
          const dx = p.s - s,
            dy = p.t - t
          const axis = Math.abs(dx * k + dy) / scale,
            across = Math.abs(dx - k * dy) / scale
          const gap = Math.max(axis - footing.width * 0.5, across - half)
          const nose = (axis + Math.abs(across - half)) / Math.SQRT2 - footing.nose * 0.5
          assert.ok(Math.min(gap, nose) > 1.4)
          checked++
        }
    })
  }
  assert.ok(checked > 0)
}

// At each masonry jog a cell-wide tangent used to put the paint at
// the end of one sleeper halfway into the gap. Check the actual fitted
// timber in chart space and the implicit centre used by corridorInk.
const mark = (s, t) => waterline(s, t) - railway - bankShift(s, t)
for (const [x, y] of [
  [37085.345, 2183.365],
  [184058.327, 242.869],
]) {
  let checked = false
  trace(station(x), station(y), (a, b, along) => {
    if (!along || Math.hypot(a.s - x, a.t - y) > 4) return
    const centre = Math.floor(along(x, y)) + 0.5
    const start = along(a.s, a.t)
    const u = (centre - start) / (along(b.s, b.t) - start)
    if (!(u >= 0 && u <= 1)) return
    const tie = sample(a, b, u)
    assert.ok(Math.hypot(tie.s - x, tie.t - y) < 0.01)
    for (const w of [-1.56, -1.3, -1.012, 1.012, 1.3, 1.56]) {
      const { s, t } = sample(a, b, u, w)
      const dx = (mark(s + 0.001, t) - mark(s - 0.001, t)) / 0.002
      const dy = (mark(s, t + 0.001) - mark(s, t - 0.001)) / 0.002
      const d = mark(s, t) / (dx * dx + dy * dy)
      const phase = along(s - dx * d, t - dy * d)
      assert.ok(Math.abs(phase - centre) * pitch < 0.03)
      if (Math.abs(w) === 1.3) assert.ok(Math.abs(along(s, t) - centre) > 0.49)
    }
    checked = true
  })
  assert.ok(checked)
}

// All three yard rotations must reach the right side of the gate.
// Keep the road off the apron, service train, station and loading quays.
assert.equal(gate.start, 69)
assert.equal(gate.raised, 132)
for (const port of Object.values(ports)) {
  const { s: a, t: b } = port.axis
  // From the apron lane, clear both 41 m roofs and their loading bays
  // at x=42 and 89 before blending back to the full-width road.
  const sign = a > 0 ? 1 : -1
  for (let m = gate.start + 0.25; m <= gate.raised; m += 0.25) {
    const x = gateCentre(m)
    if (m <= 99) assert.ok(x - 2.5 > 42 + 20.5 && x + 2.5 < 89 - 20.5)
    const s = port.s - x * a + m * b * sign
    const t = port.t - x * b - m * a * sign
    assert.ok(besideCustomsRoad(s, t))
    assert.ok(!besideCustomsRoad(s - 6.1 * a, t - 6.1 * b))
  }
  let count = 0
  trace(
    station(port.s - 44 * a - 288 * b),
    station(port.t - 44 * b - (a ? 288 : 0)),
    (p, q, along) => {
      assert.equal(along, null)
      const x = port.s - p.s,
        y = port.t - p.t
      const u = x * a + y * b,
        v = (y * a - x * b) * (a > 0 ? -1 : 1)
      assert.ok(v <= -132 && v >= -gateEnd(a))
      assert.ok(Math.abs(u - 43.7 + 32 * Math.sin(0.02 * v)) < 1e-8)
      assert.equal(p.h, port.elevation)
      assert.ok(besideCustomsRoad(p.s, p.t))
      count++
    },
  )
  assert.equal(count, (gateEnd(a) - 132) / 3)
}

// A boundary crossing changes which sections are uploaded. Neither the
// visible part of either line nor the allocation may change on return.
const root = new T.Group()
const shared = {}
const follow = riverLines(root, shared, '', '', terrain)
assert.ok(detours.length > 0)
assert.deepEqual(shared.railJoints.value.slice(0, detours.length), new Float32Array(detours))
assert.equal(root.children.length, 2)
const [line, road] = root.children
assert.equal(line.material, road.material)
assert.equal(line.material.uniforms, shared)
// Both iron heads clear the sleeper tops. Their centres use the gauge
// of the mountain express, even though its track is on a different deck.
const { face, position } = line.geometry.attributes
const steel = new Set()
for (let i = 0; i < face.count; i++) {
  if (face.getX(i) !== 1) continue
  assert.ok(position.getY(i) > 0.68)
  steel.add(Math.round(1000 * position.getX(i)))
}
assert.deepEqual(
  [...steel].sort((a, b) => a - b),
  [-1076, -948, 948, 1076],
)
const buffers = root.children.map((m) => m.geometry.attributes.firstPost.data)
const here = { s: 36160, t: 1984, altitude: 501 }
const copy = () =>
  root.children.map((mesh, i) => {
    const geometry = mesh.geometry
    const rows = geometry.attributes.firstPost.data
    assert.ok(mesh.visible && geometry.instanceCount > 100)
    assert.equal(rows, buffers[i])
    assert.equal(rows.stride, 16)
    assert.ok(geometry.instanceCount < rows.count)
    return rows.array.slice(0, rows.stride * geometry.instanceCount)
  })
follow(here)
const first = copy()
const version = buffers.map((rows) => rows.version)
follow({ ...here, s: here.s + block * 0.49 })
assert.deepEqual(
  buffers.map((rows) => rows.version),
  version,
)
follow({ ...here, s: here.s + block * 0.51 })
const next = copy()
function overlap(rows) {
  const saved = []
  for (let i = 0; i < rows.length; i += 16)
    if (Math.abs(rows[i] - here.s) < 170 && Math.abs(rows[i + 2] - here.t) < 170)
      saved.push(...rows.subarray(i, i + 16))
  return saved
}
assert.deepEqual(next.map(overlap), first.map(overlap))
follow({ ...here, t: here.t - block * 0.51 })
assert.deepEqual(copy().map(overlap), first.map(overlap))
follow({ ...here, altitude: 9000 })
assert.ok(root.children.every((mesh) => !mesh.visible))
follow({ s: 299745, t: -9446, altitude: 900 })
follow(here)
assert.deepEqual(copy(), first)

// node scripts/corridors-test.mjs --map
// Exercise the entire chart on demand. The corners bound every bilinear
// waterline cell, so no distant bend is skipped. Use disjoint squares here,
// independently of the overlapping 64 m stations selected in the game.
if (process.argv.includes('--map')) {
  const squares = new Map(),
    buckets = new Map(),
    ends = new Map()
  const id = (x, y) => x * 16384 + y
  const side = 2 * extent
  function include(s, t) {
    const x = side * Math.floor(s / side) + extent,
      y = side * Math.floor(t / side) + extent
    squares.set(id(x, y), [x, y])
  }
  // Bound the change in signed water distance across a whole strip.
  // The maximum gradient of each bilinear cell lies at a corner.
  const { step } = grid
  let gradient = 0,
    dry = Infinity
  for (let j = 0; j < grid.height - 1; j++) {
    const y = grid.t + j * step
    for (let i = 0; i < grid.width - 1; i++) {
      const x = grid.s + i * step
      const a = waterline(x, y),
        b = waterline(x + step, y),
        c = waterline(x, y + step),
        d = waterline(x + step, y + step)
      const low = Math.min(a, b, c, d),
        high = Math.max(a, b, c, d)
      gradient = Math.max(
        gradient,
        Math.hypot(
          Math.max(Math.abs(a - b), Math.abs(c - d)),
          Math.max(Math.abs(a - c), Math.abs(b - d)),
        ) / step,
      )
      if ((low <= railway + clearance && high >= railway) || (low <= towpath && high >= towpath))
        include(x, y)
    }
  }
  for (const p of Object.values(ports))
    for (let y = -576; y <= 576; y += block)
      for (let x = -576; x <= 576; x += block) include(p.s + x, p.t + y)
  let railCount = 0,
    roadCount = 0,
    joined = 0,
    high = 0,
    edge = 0,
    offset = 0
  for (const [x, y] of squares.values())
    trace(x, y, (a, b, along) => {
      const { s, t, h } = sample(a, b, 0.5)
      const customs = !along && besideCustomsRoad(s, t)
      // Access roads include a small skirt shared by two adjacent squares.
      if (customs && (s < x - extent || s >= x + extent || t < y - extent || t >= y + extent))
        return
      // Bound the distance from the midpoint to either skirt, even
      // along a bend. Include rounding at the far end of the map.
      const reach = 3.57 + 0.5 * Math.hypot(a.s - b.s, a.t - b.t) + 0.05
      dry = Math.min(dry, waterline(s, t) - gradient * reach)
      const i = Math.floor(s / block),
        j = Math.floor(t / block)
      const key = id(i, j)
      if (!buckets.has(key)) buckets.set(key, [i, j, 0, 0])
      buckets.get(key)[along ? 2 : 3]++
      if (along) railCount++
      else roadCount++
      for (const p of [a, b]) {
        if (!p.grow) continue
        const address = (along ? 'rail' : 'road') + tag(p)
        const far = ends.get(address)
        const u = along ? along(p.s, p.t) : 0
        if (far) {
          assert.ok(Math.abs(u - far.u - Math.round(u - far.u)) < 0.001)
          assert.ok(Math.hypot(far.p.nx - p.nx, far.p.ny - p.ny, far.p.h - p.h) < 0.00001)
          ends.delete(address)
          joined++
        } else ends.set(address, { p, u })
      }
      if (a.grow < 0.999 || b.grow < 0.999) return
      const level = height(s, t) - h
      high = Math.max(high, level)
      assert.ok(level < (along ? 0.4 : 0.18))
      if (!customs)
        offset = Math.max(
          offset,
          Math.abs(waterline(s, t) - (along ? railway + bankShift(s, t) : towpath)),
        )
      for (const w of [-3.57, 3.57]) {
        const lip = sample(a, b, 0.5, w)
        edge = Math.max(edge, lip.h - height(lip.s, lip.t))
      }
    })
  assert.ok(railCount > 400000 && roadCount > 400000 && joined > 800000)
  assert.ok(offset < 0.05 && edge < 0.41)
  // 44 m is the largest water edge filter width in terrain.js.
  assert.ok(dry > 44, 'Wet road profile at ' + dry)
  // Open ends only where the two banks meet the ends of the chart.
  assert.equal(ends.size, 8)
  for (const { p } of ends.values()) assert.ok(p.s === grid.s || p.s === grid.s + grid.width * step)
  // Include the skirt and one block of margin on each side. This counts
  // every possible update square even in the middle of a hairpin bend.
  const counts = new Map()
  const radius = extent / block
  let rails = 0,
    roads = 0
  for (const [i, j, r, d] of buckets.values()) {
    for (let x = i - radius; x <= i + radius + 1; x++)
      for (let y = j - radius; y <= j + radius + 1; y++) {
        const key = id(x, y)
        if (!counts.has(key)) counts.set(key, [0, 0])
        const n = counts.get(key)
        rails = Math.max(rails, (n[0] += r))
        roads = Math.max(roads, (n[1] += d))
      }
  }
  assert.ok(rails < buffers[0].count && roads < buffers[1].count)
  console.log({
    railCount,
    roadCount,
    dry,
    joined,
    open: ends.size,
    offset,
    high,
    edge,
    stations: counts.size,
    rails,
    roads,
  })
}
