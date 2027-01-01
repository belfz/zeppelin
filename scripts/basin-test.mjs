import assert from 'node:assert/strict'
import { Group, Vector4 } from 'three'
import { falkenau } from '../src/passage/falkenau.js'
import { terrain } from './dispatch-fixture.mjs'
import { capital } from '../src/passage/basin.js'
import { buildable, randomStream } from '../src/passage/parishes.js'
import { clamp, ports } from '../src/passage/route.js'
import { settlementSites } from '../src/passage/woodlots.js'

const f = ports.falkenau

// Record the print in metres before the outer canvas scale. A frontage
// covers its own origin and extends from the street into the house.
function survey() {
  const fronts = [],
    streets = [],
    roofs = [],
    paint = new Set()
  const plan = {
    scale() {},
    save() {
      this.lot = true
    },
    restore() {
      this.lot = false
    },
    translate(x, y) {
      this.origin = [x, y]
    },
    rotate(a) {
      this.turn = a
    },
    fillRect(x, y, w, d) {
      if (this.lot && x < 0 && y < 0 && x + w > 0 && y + d > 0)
        fronts.push([...this.origin, this.turn, -y, w])
    },
    beginPath() {},
    moveTo(x, y) {
      this.start = [x, y]
    },
    lineTo(x, y) {
      this.end = [x, y]
    },
    stroke() {
      paint.add([...this.start, ...this.end, this.lineWidth].join())
    },
  }
  const sites = settlementSites()
  const street = sites.street
  sites.street = (s, t, a, b, width) => {
    assert.equal(roofs.length, 0, 'a street was added after the first roof')
    streets.push([s - f.s, t - f.t, a - f.s, b - f.t, width])
    street(s, t, a, b, width)
  }
  function plant(kind, s, t, w, h, d, yaw, colour) {
    if (kind === 2) return
    if (!sites.available(s, t, w, d, yaw) || !buildable(terrain, null, true, s, t, w, h, d, yaw))
      return false
    sites.house(s, t, w, d, yaw)
    roofs.push([kind, s - f.s, t - f.t, w, h, d, yaw, colour])
    return true
  }
  const original = globalThis.document
  try {
    globalThis.document = { createElement: () => ({ getContext: () => plan }) }
    capital({ basin: {} }, plant, randomStream(f.s), sites)
  } finally {
    if (original === undefined) delete globalThis.document
    else globalThis.document = original
  }
  for (const road of streets) assert.ok(paint.has(road.join()), 'reserved road differs from print')
  return { streets, roofs, fronts }
}

function distance(x, y, [u, v, p, q]) {
  const dx = p - u,
    dy = q - v
  const along = clamp(((x - u) * dx + (y - v) * dy) / (dx * dx + dy * dy), 0, 1)
  return Math.hypot(u + dx * along - x, v + dy * along - y)
}

const city = survey()
assert.deepEqual(survey(), city)
const { streets, roofs, fronts } = city
const homes = roofs.filter(([kind]) => kind !== 4)
assert.ok(homes.length > 900 && homes.length < roofs.length)
assert.equal(fronts.length, homes.length, 'vacant lot or missing house platform')
for (const [i, [, x, y, w, , d, yaw]] of homes.entries()) {
  const [a, b, turn, reach, width] = fronts[i]
  assert.ok(Math.hypot(x - a, y - b) < 0.001 && turn === -yaw && width >= 1.12 * w)
  // Trace the +Z door axis to the street, including the houses at the
  // ends of lanes. The footprint must stop short of the near kerb.
  const s = x - reach * Math.sin(yaw),
    t = y - reach * Math.cos(yaw)
  const served = streets.some(
    (road) => reach > 0.56 * d + road[4] / 2 && distance(s, t, road) < 0.001,
  )
  assert.ok(served, 'door faces away from the street')
}

// A road either joins another street, serves an outlying farm or
// terminates on the Aue bridge. The quays stay above the towpath.
for (const road of streets) {
  const [x, y, a, b, span] = road
  for (const [s, t] of [
    [x, y],
    [a, b],
  ]) {
    if (t === -94 && Math.abs(s - 1000) === 220) continue
    if (streets.some((r) => r !== road && distance(s, t, r) < r[4] / 2)) continue
    assert.ok(
      homes.some(([, u, v]) => Math.hypot(s - u, t - v) < 48),
      'lane trails off into a field',
    )
  }
  const n = Math.ceil(Math.hypot(x - a, y - b) / 12)
  for (let i = 0; i <= n; i++) {
    const s = x + ((a - x) * i) / n,
      t = y + ((b - y) * i) / n
    if (t === -94 && Math.abs(s - 1000) < 330) continue
    assert.ok(terrain.survey.waterline(f.s + s, f.t + t) > 135 + span / 2)
  }
}

// Check the corners of both squares as well as the bridge approaches.
for (const [, x, y, w, , d, yaw] of roofs) {
  const c = Math.abs(Math.cos(yaw)),
    k = Math.abs(Math.sin(yaw))
  const a = 0.56 * (w * c + d * k),
    b = 0.56 * (d * c + w * k)
  assert.ok(Math.abs(x) > 190 + a)
  assert.ok(Math.abs(x + 625) > 96 + a || Math.abs(y + 458) > 108 + b)
  assert.ok(Math.abs(x - 476) > 87 + a || Math.abs(y - 253) > 102 + b)
  assert.ok(Math.abs(x - 1000) > 300 + a || Math.abs(y + 94) > 32 + b)
}
// Looking at the cathedral from +X, clock hands point up (+Y) and
// right (-Z) at 03:00. Reopening at 09:00 must reverse both hour hands.
const root = new Group()
const parishClock = { value: new Vector4(0, 1, 1, 0) }
const skyline = falkenau(root, terrain.survey, { parishClock, day: { value: 1 } })
const here = { ...f, altitude: 1470 }
skyline(here, 2)
const rods = root.children
  .find((group) => group.name.startsWith('Falkenau'))
  .children.find(
    (mesh) => mesh.isInstancedMesh && mesh.geometry.type === 'CylinderGeometry',
  ).instanceMatrix
function checkDials(hour) {
  assert.equal(rods.updateRanges.length, 4)
  let minutes = 0
  for (const { start, count } of rods.updateRanges) {
    assert.equal(count, 16)
    const up = rods.array[start + 5],
      right = -rods.array[start + 6]
    if (Math.abs(up - 4.5) < 1e-5 && Math.abs(right) < 1e-5) minutes++
    else assert.ok(Math.abs(up) < 1e-5 && Math.abs(right - hour * 3.1) < 1e-5)
  }
  assert.equal(minutes, 2)
}
checkDials(1)
const version = rods.version
skyline(here, 3)
assert.equal(rods.version, version)
parishClock.value.set(0, 1, -1, 0)
skyline(here, 4)
assert.equal(rods.version, version + 1)
checkDials(-1)
console.log(
  'Verified repeatable Falkenau streets, market squares, clocks and',
  fronts.length,
  'frontages.',
)
