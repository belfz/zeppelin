import { clamp, ports } from './route.js'

// Index the actual eaves and road widths before admitting trees in any
// district. Ground cover can then ask about the same corners and clearings.
const key = (i, j) => i * 8192 + j
// One chart cell per bucket. This keeps the same eave intersections at
// bends while avoiding thousands of duplicate buckets across the yards.
const bin = (x) => Math.floor(x / 128)
function cover(index, x, z, reachX, reachZ, item) {
  for (let i = bin(x - reachX); i <= bin(x + reachX); i++) {
    for (let j = bin(z - reachZ); j <= bin(z + reachZ); j++) {
      const k = key(i, j)
      const list = index.get(k)
      if (list) list.push(item)
      else index.set(k, [item])
    }
  }
}

export function settlementSites() {
  const yards = new Map(),
    woods = new Map()
  const stems = []
  // A 32 m halo covers the half diagonal of the largest eaves plus
  // their gap. Testing the centre bin also works across district lines.
  function reserve(s, t, c, k, w, d, gap, round = false) {
    const x = Math.abs(c) * w + Math.abs(k) * d + 32
    const z = Math.abs(c) * d + Math.abs(k) * w + 32
    cover(yards, s, t, x, z, { s, t, c, k, w, d, gap, round })
  }
  function house(s, t, w, d, yaw) {
    reserve(s, t, Math.cos(yaw), Math.sin(yaw), w * 0.56, d * 0.56, 1)
  }
  function street(s, t, x, z, span) {
    const length = Math.hypot(x - s, z - t)
    if (!length) return square(s, t, span / 2)
    reserve(
      (x + s) / 2,
      (t + z) / 2,
      (x - s) / length,
      (t - z) / length,
      (length + span) / 2,
      span / 2,
      0.6,
    )
  }
  function square(s, t, radius) {
    reserve(s, t, 1, 0, radius, radius, 0.6, true)
  }
  function plaza(s, t, halfWidth, halfDepth) {
    reserve(s, t, 1, 0, halfWidth, halfDepth, 1)
  }
  function available(s, t, w, d, yaw) {
    const neighbours = yards.get(key(bin(s), bin(t)))
    if (!neighbours) return true
    const c = Math.cos(yaw),
      k = Math.sin(yaw)
    w *= 0.56
    d *= 0.56
    for (const p of neighbours) {
      // Project both footprints onto both pairs of axes. A circle or
      // world-aligned rectangle loses too many corner lots on a bend.
      const x = s - p.s,
        y = t - p.t
      const u = Math.abs(x * c - y * k),
        v = Math.abs(x * k + y * c)
      if (p.round) {
        if (Math.max(0, u - w) ** 2 + Math.max(0, v - d) ** 2 < (p.w + p.gap) ** 2) return false
        continue
      }
      const a = Math.abs(c * p.c + k * p.k),
        b = Math.abs(k * p.c - c * p.k)
      if (
        u < w + p.w * a + p.d * b + p.gap &&
        v < d + p.d * a + p.w * b + p.gap &&
        Math.abs(x * p.c - y * p.k) < p.w + w * a + d * b + p.gap &&
        Math.abs(x * p.k + y * p.c) < p.d + d * a + w * b + p.gap
      )
        return false
    }
    return true
  }
  function clear(s, t, r, tree = false) {
    if (!tree && Math.abs(s - ports.falkenau.s) < 2050 && Math.abs(t - ports.falkenau.t) < 1740)
      return false
    const buildings = yards.get(key(bin(s), bin(t)))
    if (!buildings) return true
    for (const p of buildings) {
      const u = (s - p.s) * p.c - (t - p.t) * p.k
      const v = (s - p.s) * p.k + (t - p.t) * p.c
      if (Math.abs(u) <= p.w + r && Math.abs(v) <= p.d + r) return false
    }
    return true
  }
  function wood(s, t) {
    const trees = woods.get(key(bin(s), bin(t)))
    let cover = 0
    if (trees)
      for (const i of trees) {
        const x = s - stems[i],
          z = t - stems[i + 1]
        cover = Math.max(cover, 1 - (x * x + z * z) * stems[i + 2])
      }
    return cover
  }
  function claim(s, t, w) {
    // Allow for the widest broadleaf sprays and the tilt of the leader.
    const tip = 0.66 * w
    const mast = Math.min(Math.abs(s - ports.seeburg.s), Math.abs(s - ports.valdora.s))
    if (mast < 900 + tip && Math.abs(t) < (mast < 405 + tip ? 505 : 124) + tip) return false
    if (Math.abs(s - ports.falkenau.s) < 190 + tip && Math.abs(t - ports.falkenau.t) < 3400 + tip)
      return false
    if (!clear(s, t, tip, true) || wood(s, t) > 0.943) return false
    const r = w * 1.05
    cover(woods, s, t, r, r, stems.length)
    stems.push(s, t, 1 / (r * r))
    return true
  }
  return { house, street, square, plaza, available, clear, claim, wood }
}

const palette = [0x34553d, 0x405e39, 0x697b39, 0x607238]
const spread = [0.393, 0.492, 0.566, 0.818]

// Keep the five original random draws per tree, even above the treeline
// or on an empty slope. Each stand retains its original neighbours.
export function stand(s, t, { elevation }, rand, plant) {
  const turn = s * 0.018 + t * 0.04,
    co = Math.cos(turn),
    si = Math.sin(turn)
  const high = elevation(s, t)
  const east = (elevation(s + 64, t) - elevation(s - 64, t)) / 128
  const south = (elevation(s, t + 64) - elevation(s, t - 64)) / 128
  const grade = Math.hypot(east, south)
  const exposed = clamp((high - 1220) / 750 + grade * 0.6 - 0.45 * south, 0, 1)
  const shelter = (0.5 + 0.5 * si) * (1 - exposed)
  const breadth = 46 + Math.abs(co) * 33
  for (let j = 0; j < 68; j++) {
    const vigour = rand(),
      a = rand() * 6.28318,
      r = rand(),
      angle = rand() * Math.PI,
      family = rand()
    if (high > 2060 || vigour < exposed * 0.26) continue
    const u = (j % 4 === 0 ? 66 : -19) + Math.cos(a) * r * (breadth + 24 * Math.cos(3 * a))
    const v = Math.sin(a) * r * breadth * 0.86 + u * 0.185 + 13 * Math.cos(u * 0.028)
    if ((u - 29 * si) ** 2 + (v + 18 * co) ** 2 < (8 + 11 * exposed) ** 2) continue
    const x = s + u * co - v * si,
      z = t + u * si + v * co
    const form =
      family < 0.33 + exposed * 0.14
        ? 0
        : family < 0.61 + shelter * 0.12
          ? 1
          : high > 1390 || family < 0.8 + 0.1 * exposed
            ? 2
            : 3
    const h =
      (14 + 18 * vigour) *
      (1 - 0.36 * r * r) *
      (1 - 0.29 * exposed + 0.073 * shelter) *
      (form === 3 ? 0.67 : 1)
    const w = h * spread[form]
    plant(2, x, z, w, h, w, angle, palette[form])
    // Seedlings favour a sheltered fringe rather than the parent trunk.
    if (r > 0.49 && family < 0.55 + shelter * 0.18) {
      const height = h * (0.23 + 0.32 * r)
      const width = height * spread[form]
      const gap = w * 0.65 + 4
      plant(
        2,
        x + gap * Math.cos(a + turn),
        z + gap * Math.sin(a + turn),
        width,
        height,
        width,
        angle + 1.53,
        palette[form],
      )
    }
  }
}
