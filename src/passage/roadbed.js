import { crossings } from './crossings.js'
import { grid, railway, towpath } from './relief.js'
import { ports, mix, ramp } from './route.js'
import { groundSurface } from './surface.js'

// Each section lives on one side of the waterline. Follow the stored
// bilinear contours instead of estimating the bank from the river spline.
// A rounded station leaves 32 m for the next update in every direction.
export const block = 64
export const extent = 256
export const pitch = 0.82
const scan = grid.step / 8
const stone = crossings.filter(([, , k]) => k > 0)
const brackets = (a, b) => (a < 0 ? b >= 0 : b < 0)

// The two masonry bridges have one pier directly over the positive-t
// bank line. Ease the lower line inland through the clear space below
// the arches. The flat approach and exit ease both direction and
// curvature. Leave < 2 m of shift at the edge of the bridge clearing.
export const clearance = 13
export const shoulder = 60
export function bankShift(s, t) {
  for (const [x, z, k, , left, right] of stone) {
    const v = t - z
    if (v > left && v < right) {
      const d = Math.abs(s - x - k * v)
      if (d < shoulder) {
        const u = d / shoulder
        return clearance * (1 - u * u * u * (10 - u * (15 - 6 * u)))
      }
    }
  }
  return 0
}

const airfields = Object.values(ports)
// The first two 41 m shed roofs straddle a 6 m gap. Hold the lane on
// its centreline until both eaves are clear, then ease into the raised
// sinusoidal approach. Use these same stations for the customs paint.
export const gate = { start: 69, x: (42 + 89) / 2, clear: 99, raised: 132 }
export function gateCentre(m) {
  return mix(gate.x, 43.7 + 32 * Math.sin(m * 0.02), ramp(gate.clear, gate.raised, m))
}

// Stop in open space before the first occupied lots. The key is
// the axis of the yard. All three lengths are whole 3 m sections.
export const gateEnd = (axis) => (axis > 0 ? 480 : axis < 0 ? 438 : 246)

// Use the same mirrored yard frame for buildings and the raised road.
// Project the eaves across the road even at the sharpest part of a bend.
export function besideCustomsRoad(s, t, radius = 0) {
  for (const port of airfields) {
    const x = port.s - s,
      y = port.t - t
    if (Math.abs(x) > 500 + radius || Math.abs(y) > 500 + radius) continue
    const { s: a, t: b } = port.axis
    const m = (y * a - x * b) * (a > 0 ? 1 : -1)
    if (
      m > gate.start - radius &&
      m < gateEnd(a) + radius &&
      Math.abs(x * a + y * b - gateCentre(m)) < 6 + radius * 1.2
    )
      return true
  }
  return false
}

export function roadSurvey(relief, detours) {
  const { waterline } = relief
  const { height } = groundSurface(relief)
  const rail = (s, t) => waterline(s, t) - bankShift(s, t) - railway
  const path = (s, t) => waterline(s, t) - towpath

  // Fit a tilted bed to the actual triangles. A small crown fills ruts
  // at cell boundaries. Fade back to the cut in the hillside wherever a
  // physical bed would be too steep or the contour folds back on itself.
  function post(s, t, nx, ny, grow) {
    const a = height(s - 2 * nx, t - 2 * ny),
      b = height(s + 2 * nx, t + 2 * ny)
    const h = height(s, t)
    const tilt = (b - a) * 0.25
    grow *= 1 - ramp(0.14, 0.28, Math.max(Math.abs(tilt), Math.abs(h - 0.5 * (a + b))))
    return { s, t, h, nx, ny, tilt, grow }
  }

  // A bilinear cell has straight edges. Only an inland jog around a
  // masonry footing can make the edge root non-linear.
  function crossing(distance, x, y, w, h, a, b) {
    let u = a / (a - b)
    if (distance === rail && Math.abs(rail(x + w * u, y + h * u)) > 0.0001) {
      let lo = 0,
        hi = 1
      for (let j = 0; j < 20; j++) {
        u = (lo + hi) * 0.5
        if (brackets(a, rail(x + w * u, y + h * u))) hi = u
        else lo = u
      }
    }
    return [x + w * u, y + h * u]
  }

  // Put a complete number of timbers between each pair of 128 m chart
  // edges. Neither a partial sleeper nor a double one can straddle the
  // edge where the neighbouring cell has a slightly different tangent.
  let cellS, cellT, along
  function tieLine(s, t, collect) {
    const size = grid.step
    const x = Math.floor(s / size) * size
    const y = Math.floor(t / size) * size
    if (cellS === x && cellT === y) return along
    cellS = x
    cellT = y
    const a = waterline(x, y),
      b = waterline(x + size, y)
    const c = waterline(x, y + size),
      d = waterline(x + size, y + size)
    const nx = c + d - a - b,
      ny = a + c - b - d
    const scale = 1 / (Math.max(Math.hypot(nx, ny), 1) * pitch)
    const run = (s, t) => ((s - x) * nx + (t - y) * ny) * scale
    let lo = Infinity,
      hi = -Infinity
    let curved = false
    function edge(s, t, w, h) {
      const a = rail(s, t),
        b = rail(s + w, t + h)
      if (!brackets(a, b)) return
      const point = crossing(rail, s, t, w, h, a, b)
      if (collect && bankShift(...point) > 0.0001) curved = true
      const u = run(...point)
      lo = Math.min(lo, u)
      hi = Math.max(hi, u)
    }
    edge(x, y, size, 0)
    edge(x, y + size, size, 0)
    edge(x, y, 0, size)
    edge(x + size, y, 0, size)
    if (hi > lo) {
      const rate = Math.round(hi - lo) / (hi - lo)
      along = (s, t) => (run(s, t) - lo) * rate
      if (curved) collect.push(x, y, -lo * rate, rate)
    } else along = run
    return along
  }

  // A handful of chart edges pass through the non-linear detours.
  // Solve their stations once. The distant painted sleepers can then
  // match the hardware without running root-finders for each pixel.
  if (detours) {
    const size = grid.step
    const base = (x) => Math.floor(x / size) * size
    for (const [x, z, k, , left, right] of stone) {
      for (let y = base(z + left); y < z + right; y += size) {
        const mid = x + k * (y - z)
        for (let s = base(mid - shoulder); s < mid + k * size + shoulder; s += size)
          tieLine(s, y, detours)
      }
    }
  }

  function section(distance, s, t) {
    // At a cell edge the symmetric difference returns the bisector,
    // independent of which neighbouring tile supplied this point.
    let x, y, g
    for (let i = 0; i < 2; i++) {
      x = (distance(s + 2, t) - distance(s - 2, t)) * 0.25
      y = (distance(s, t + 2) - distance(s, t - 2)) * 0.25
      g = Math.hypot(x, y)
      if (g < 0.25) return post(s, t, 1, 0, 0)
      x /= g
      y /= g
      const d = distance(s, t) / g
      s -= d * x
      t -= d * y
    }
    const grow = ramp(0.43, 0.75, g) * (1 - ramp(1.43, 1.66, g))
    return post(s, t, x, y, grow)
  }

  // Each cell is extracted the same way after a reversal or a reload.
  // Never emit zero-length sections at a corner shared by four cells.
  function trace(x, y, distance, a, b, c, d, emit) {
    const edges = []
    const size = scan
    if (brackets(a, b)) edges.push(crossing(distance, x, y, size, 0, a, b))
    if (brackets(b, d)) edges.push(crossing(distance, x + size, y, 0, size, b, d))
    if (brackets(c, d)) edges.push(crossing(distance, x, y + size, size, 0, c, d))
    if (brackets(a, c)) edges.push(crossing(distance, x, y, 0, size, a, c))
    // Resolve the rare saddle by the bilinear determinant.
    if (edges.length === 4 && a * d < b * c) edges.push(edges.shift())
    const along = distance === rail ? tieLine(x, y) : null
    for (let i = 0; i < edges.length; i += 2) {
      const [x0, y0] = edges[i],
        [x1, y1] = edges[i + 1]
      const repeats = along ? Math.abs(along(x0, y0) - along(x1, y1)) : 0
      const count = Math.ceil(Math.max(Math.hypot(x1 - x0, y1 - y0) / 3.2, repeats / 4))
      let start = section(distance, x0, y0)
      for (let j = 1; j <= count; j++) {
        const end = section(distance, mix(x0, x1, j / count), mix(y0, y1, j / count))
        if (start.grow || end.grow) emit(start, end, along)
        start = end
      }
    }
  }

  const count = (extent * 2) / scan
  const row = new Float64Array(count + 1)
  function contour(x, y, distance, emit) {
    for (let i = 0; i <= count; i++) row[i] = distance(x + i * scan, y)
    for (let j = 0; j < count; j++) {
      const t = y + j * scan
      let a = row[0],
        c = (row[0] = distance(x, t + scan))
      for (let i = 0; i < count; i++) {
        const s = x + i * scan
        const b = row[i + 1],
          d = (row[i + 1] = distance(s + scan, t + scan))
        if (brackets(a, b) || brackets(c, d) || brackets(a, c))
          trace(s, t, distance, a, b, c, d, emit)
        a = b
        c = d
      }
    }
  }

  // Follow the same customs access road and mirror as serviceRoads().
  // Start beyond the gate, clear of the pavement and the loading gear.
  function customs(s, t, emit) {
    for (const port of airfields) {
      if (Math.abs(s - port.s) > extent + 510 || Math.abs(t - port.t) > extent + 510) continue
      const { s: a, t: b } = port.axis,
        sign = a > 0 ? 1 : -1
      const stop = gateEnd(a)
      let start
      for (let m = gate.raised; m <= stop; m += 3) {
        const x = gateCentre(m)
        const u = port.s - x * a + m * b * sign
        const v = port.t - x * b - m * a * sign
        if (Math.abs(u - s) > extent + 4 || Math.abs(v - t) > extent + 4) {
          start = undefined
          continue
        }
        const k = ramp(gate.raised, 168, m) * (1 - ramp(Math.min(294, stop - 48), stop, m))
        const end = post(u, v, -a, -b, k)
        if (start) emit(start, end, null)
        start = end
      }
    }
  }

  return (s, t, emit) => {
    contour(s - extent, t - extent, rail, emit)
    contour(s - extent, t - extent, path, emit)
    customs(s, t, emit)
  }
}
