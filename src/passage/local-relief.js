import { airway, bergtor } from './airway.js'
import { crossings } from './crossings.js'
import { outposts } from './drop/outposts.js'
import { clamp, mix, ports, ramp } from './route.js'

// A signed correction to the 128 m survey. Every stored value is exactly
// representable in half precision and bilinear interpolation is linear
// in the correction. The broad heights and water never need duplicating.
export const localStep = 16
export const maxDisplacement = 32
const side = 8
const spacing = localStep * side
const tilesAcross = 64
const slotAt = (x, y) => (y & (tilesAcross - 1)) * tilesAcross + (x & (tilesAcross - 1))
const keyAt = (x, y) => x * 65536 + y
const precision = 32
const limit = maxDisplacement * precision
const sites = Object.values(outposts).map((o) => o.site)
const destinations = [ports.seeburg, ports.valdora, ...sites]
// The saddle is common to all five paths. The two east-west finals
// already lie in the protected strip down the main valley.
const routes = destinations.flatMap((dest, i) => {
  const { legs } = airway(ports.falkenau, dest)
  return legs.slice(i === 0 ? 0 : 1).filter(({ start, end }) => start.t !== 0 || end.t !== 0)
})
const masts = Object.values(ports)

// Evaluate clearance once per regional post. The quiet margins include
// a full 128 m cell diagonal so interpolation cannot bleed into a final.
function reserve(s, t) {
  const nearest = Math.abs(t)
  if (nearest <= 512) return 0
  let k = ramp(512, 980, nearest)
  for (const site of sites) {
    const x = s - site.s,
      y = t - site.t
    k = Math.min(k, ramp(1550 ** 2, 2200 ** 2, x * x + y * y))
  }
  for (const port of masts) {
    const x = s - port.s,
      y = t - port.t
    k = Math.min(k, ramp(4200 ** 2, 5500 ** 2, x * x + y * y))
  }
  for (const [x, y, skew, , a, b] of crossings) {
    const v = t - y
    const d = Math.max(Math.abs(s - x - skew * v), a - v, v - b)
    k = Math.min(k, ramp(420, 715, d))
  }
  if (t >= 0 || !k) return k
  let gap = Infinity
  for (const leg of routes) {
    const x = s - leg.start.s,
      y = t - leg.start.t
    const along = clamp(x * leg.s + y * leg.t, 0, leg.distance)
    const ds = x - leg.s * along,
      dt = y - leg.t * along
    gap = Math.min(gap, ds * ds + dt * dt)
  }
  return k * ramp(1100 ** 2, 1940 ** 2, gap)
}

// Fixed chart coordinates are the only seed, including west or north of
// the origin. No mutable random stream, worker or on-demand asset.
function hash(x, y) {
  let a = Math.imul(x, 0x7d348cb9) ^ Math.imul(y, 0x2c8a9b5b) ^ 0x4a13b609
  a = Math.imul(a ^ (a >>> 16), 0x7feb352d)
  return (a ^ (a >>> 15)) / 2147483648
}

// Rotate two noise fields by different angles below. This tiny reusable
// table removes the need to hash four points for each filtered sample.
const bed = new Int8Array(65536)
for (let i = 0; i < bed.length; i++) bed[i] = hash(i, 9381) * 128
function noise(s, t) {
  const x = Math.floor(s),
    y = Math.floor(t)
  let u = s - x,
    v = t - y
  u *= u * (3 - 2 * u)
  v *= v * (3 - 2 * v)
  const a = x + 257 * y
  const p = bed[a & 65535],
    q = bed[(a + 257) & 65535]
  return mix(mix(p, bed[(a + 1) & 65535], u), mix(q, bed[(a + 258) & 65535], u), v) / 128
}

export function localRelief(survey) {
  // 64×64 tiles of 8×8 signed posts, addressed modulo 8,192 m. A slot
  // holds its full world key, so a remote second aircraft can always query
  // its own ground independently. Eviction only costs a reconstruction.
  const count = tilesAcross * tilesAcross
  const values = new Int16Array(count * side * side)
  const tiles = new Int32Array(count).fill(-2147483648)
  const knots = new Int32Array(count).fill(-2147483648)
  const strength = new Float32Array(count)
  const height = new Float32Array(count)
  const curveS = new Float32Array(count)
  const curveT = new Float32Array(count)
  const acrossS = new Float32Array(count)
  const acrossT = new Float32Array(count)
  const weight = Float32Array.from({ length: side }, (_, i) => ramp(0, side, i))
  let built = 0

  function knot(x, y) {
    const slot = slotAt(x, y)
    const key = keyAt(x, y)
    if (knots[slot] === key) return slot
    knots[slot] = key
    const s = x * spacing,
      t = y * spacing
    const h = survey.elevation(s, t)
    height[slot] = h
    const permitted = reserve(s, t)
    if (!permitted) {
      curveS[slot] = curveT[slot] = strength[slot] = acrossS[slot] = acrossT[slot] = 0
      return slot
    }
    const east = survey.elevation(s + spacing, t),
      west = survey.elevation(s - spacing, t)
    const south = survey.elevation(s, t + spacing),
      north = survey.elevation(s, t - spacing)
    const dx = (east - west) / (2 * spacing),
      dy = (south - north) / (2 * spacing)
    const grade = Math.sqrt(dx * dx + dy * dy)
    // A cell touching the river, railway or towpath must keep all
    // four vertices on the survey. Include diagonal neighbours.
    let dry = Infinity
    for (let b = -spacing; b <= spacing; b += spacing)
      for (let a = -spacing; a <= spacing; a += spacing)
        dry = Math.min(dry, survey.waterline(s + a, t + b))
    const rock = ramp(184, 384, dry) * permitted
    strength[slot] = rock * (1.1 + 18 * ramp(0.045, 0.59, grade) + 10 * ramp(1330, 2570, h))
    // For centred Hermite tangents the correction to a straight line
    // is u(1-u) times the interpolated departures of the two ends
    // from their neighbours’ mean. Limit the bend at sharp crests.
    curveS[slot] = rock * clamp(h - 0.5 * (east + west), -68, 68)
    curveT[slot] = rock * clamp(h - 0.5 * (south + north), -68, 68)
    const scale = 0.85 / Math.max(0.02, grade)
    acrossS[slot] = (dx * 0.82 - dy * 0.57) * scale
    acrossT[slot] = (dy * 0.82 + dx * 0.57) * scale
    return slot
  }

  function build(x, y, slot) {
    tiles[slot] = keyAt(x, y)
    built++
    const start = slot * side * side
    const a = knot(x, y),
      b = knot(x + 1, y),
      c = knot(x, y + 1),
      d = knot(x + 1, y + 1)
    if (!(strength[a] + strength[b] + strength[c] + strength[d])) {
      values.fill(0, start, start + side * side)
      return
    }
    const s = x * spacing,
      t = y * spacing
    for (let j = 0; j < side; j++) {
      // Interpolate coefficients down both edges, then across the row.
      const dt = j * localStep,
        v = weight[j]
      const e = mix(strength[a], strength[c], v),
        f = mix(strength[b], strength[d], v)
      const h0 = mix(height[a], height[c], j / side),
        h1 = mix(height[b], height[d], j / side)
      const c0 = mix(curveS[a], curveS[c], v),
        c1 = mix(curveS[b], curveS[d], v)
      const g = (j / side) * (1 - j / side)
      const c2 = mix(curveT[a], curveT[c], j / side) * g,
        c3 = mix(curveT[b], curveT[d], j / side) * g
      const u0 = mix(acrossS[a], acrossS[c], v),
        u1 = mix(acrossS[b], acrossS[d], v)
      const w0 = mix(acrossT[a], acrossT[c], v),
        w1 = mix(acrossT[b], acrossT[d], v)
      for (let i = 0; i < side; i++) {
        const ds = i * localStep,
          u = weight[i]
        const x0 = (s + ds) * 0.82 - (t + dt) * 0.57,
          y0 = (t + dt) * 0.82 + (s + ds) * 0.57
        const dx = mix(u0, u1, u),
          dy = mix(w0, w1, u)
        const n = x0 / 94,
          m = y0 / 94
        // Stretch the cuts downhill by sampling both ways along the
        // surveyed grade. A second oblique field splits the tributaries.
        const channel = 0.46 * noise(n, m) + 0.27 * (noise(n + dx, m + dy) + noise(n - dx, m - dy))
        const sideRill = noise((n * 0.79 + m * 0.51) * 1.76, (m * 0.79 - n * 0.51) * 1.76)
        const ridge =
          0.44 * channel + 1.07 * (Math.abs(channel + 0.133 * sideRill) - 0.27) + 0.238 * sideRill
        const fraction = i / side
        const bend = mix(c0, c1, fraction) * fraction * (1 - fraction) + mix(c2, c3, u)
        // Inclined shelves run across the flutes. Neighbouring rock chips
        // break their edges at the resolution of the finer survey.
        const h = mix(h0, h1, i / side) + bend
        const grit = hash(x * side + i, y * side + j)
        const z = (h + 0.097 * (s + ds) - 0.136 * (t + dt) + 7 * grit + 13 * sideRill) / 103
        const ledge = 0.5 - Math.abs(z - Math.floor(z) - 0.5) * 2
        const value = bend + mix(e, f, u) * (ridge + 0.32 * ledge + 0.092 * grit)
        values[start + j * side + i] = clamp(Math.round(value * precision), -limit, limit)
      }
    }
  }

  // Integer post coordinates, relative to Seeburg. The renderer can
  // request any row in either direction without maintaining a cursor.
  function offset(i, j) {
    const x = Math.floor(i / side),
      y = Math.floor(j / side)
    const slot = slotAt(x, y)
    if (tiles[slot] !== keyAt(x, y)) build(x, y, slot)
    const at = slot * side * side + (j & (side - 1)) * side + (i & (side - 1))
    return values[at] / precision
  }

  function displacement(s, t) {
    // Compressed east-west travel stays in the unchanged strip.
    if (Math.abs(t) <= 512) return 0
    const x = s / localStep,
      y = t / localStep
    const i = Math.floor(x),
      j = Math.floor(y)
    return mix(
      mix(offset(i, j), offset(i + 1, j), x - i),
      mix(offset(i, j + 1), offset(i + 1, j + 1), x - i),
      y - j,
    )
  }
  return {
    ...survey,
    survey,
    offset,
    elevation: (s, t) => survey.elevation(s, t) + displacement(s, t),
    // Both interpolations are convex. Include all chart posts touched by
    // the rectangle, then the absolute bound on the signed correction.
    ceiling(s0, t0, s1, t1) {
      const bound = survey.ceiling(s0, t0, s1, t1)
      // Preserve tight bounds at the masts, on the main run and at
      // Hochgrat. These boxes fit wholly inside the reserved margins.
      if (t0 >= -512 && t1 <= 512) return bound
      if (
        t0 >= ports.falkenau.t &&
        t1 <= bergtor.t &&
        s0 >= bergtor.s - 880 &&
        s1 <= bergtor.s + 880
      )
        return bound
      for (const { s, t } of masts) {
        if (s0 >= s - 2700 && s1 <= s + 2700 && t0 >= t - 2700 && t1 <= t + 2700) return bound
      }
      return bound + maxDisplacement
    },
    // The tile buffers never grow. Count the shared noise table once.
    stats() {
      const bytes = [
        values,
        tiles,
        knots,
        strength,
        height,
        acrossS,
        acrossT,
        curveS,
        curveT,
        weight,
        bed,
      ].reduce((n, a) => n + a.byteLength, 0)
      return { bytes, built, capacity: count }
    },
  }
}
