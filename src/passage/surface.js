import { groundStep } from './relief.js'
import { fromYard, masts } from './mooring.js'
import { apron } from './apron.js'

// Same slab as port-art. Exclude buildings, ladders and the retracting mast.
const pads = Object.values(masts).map((m) => ({
  ...fromYard(m, -apron.concrete.centre),
  half: (m.axis.s ? apron.concrete.length : apron.concrete.width) / 2,
  span: (m.axis.s ? apron.concrete.width : apron.concrete.length) / 2,
  height: m.ground + apron.surface,
}))

// A swept point intersects the slab if it is inside both horizontal
// intervals and below the top for any common part of the step.
function slab(pad, s, t, y, ds, dt, dy) {
  const { half, span } = pad
  const x = s - pad.s
  t -= pad.t
  if (Math.abs(x) > half + Math.abs(ds) || Math.abs(t) > span + Math.abs(dt)) return Infinity
  let enter = 0,
    leave = 1
  if (ds) {
    enter = Math.max(enter, (-Math.sign(ds) * half - x) / ds)
    leave = Math.min(leave, (Math.sign(ds) * half - x) / ds)
  }
  if (dt) {
    enter = Math.max(enter, (-Math.sign(dt) * span - t) / dt)
    leave = Math.min(leave, (Math.sign(dt) * span - t) / dt)
  }
  if (dy < 0) enter = Math.max(enter, (pad.height - y) / dy)
  else if (y + dy * enter > pad.height) return Infinity
  return enter <= leave ? enter : Infinity
}

// Parameter of the next cell boundary in either direction. Starting
// exactly on a boundary must advance, including west of chart zero.
function next(x, dx, step) {
  if (!dx) return Infinity
  const i = dx > 0 ? Math.floor(x / step) + 1 : Math.ceil(x / step) - 1
  return (i * step - x) / dx
}

// The last survey used a 12 m diagonal. Only a migration check reads
// that grid. Every live contact and display uses the current step.
export function groundSurface(relief, step = groundStep) {
  const { elevation, waterline, ceiling } = relief
  const fields = relief.airports ? pads : []
  // Nearby triangles share almost all of their vertices. A direct-mapped
  // window stores only samples actually visited and has no tile allocation.
  const posts = new Float64Array(64 * 64)
  const keys = new Float64Array(posts.length).fill(NaN)
  function post(i, j) {
    const slot = ((i & 63) << 6) | (j & 63)
    const key = i * 1048576 + j
    if (keys[slot] !== key) {
      keys[slot] = key
      posts[slot] = elevation(i * step, j * step)
    }
    return posts[slot]
  }
  function triangle(s, t) {
    const x = s / step,
      z = t / step
    const i = Math.floor(x),
      j = Math.floor(z)
    const u = x - i,
      v = z - j
    const b = post(i + 1, j),
      c = post(i, j + 1)
    if (u + v <= 1) return (1 - u - v) * post(i, j) + u * b + v * c
    return (u + v - 1) * post(i + 1, j + 1) + (1 - v) * b + (1 - u) * c
  }
  function height(s, t) {
    let y = triangle(s, t)
    for (const p of fields)
      if (Math.abs(s - p.s) <= p.half && Math.abs(t - p.t) <= p.span) y = Math.max(y, p.height)
    return y
  }

  // A hillside can be close to one fin and hundreds of metres below the
  // other end. Cache a tight upper bound on the triangles under each
  // two-cell square, padded by at least the point's entire sweep. Most of
  // the hull can skip the plane intersections even below a ridge.
  const tile = step * 2
  const maxima = new Float64Array(32 * 32)
  const tiles = new Float64Array(maxima.length).fill(NaN)
  function localPeak(s, t) {
    const i = Math.floor(s / tile),
      j = Math.floor(t / tile)
    const slot = (i & 31) * 32 + (j & 31),
      key = i * 1048576 + j
    if (tiles[slot] !== key) {
      let peak = -Infinity
      for (let x = i * 2 - 2; x <= i * 2 + 4; x++)
        for (let z = j * 2 - 2; z <= j * 2 + 4; z++) peak = Math.max(peak, post(x, z))
      for (const field of fields)
        if (
          Math.abs((i + 0.5) * tile - field.s) <= field.half + 1.5 * tile &&
          Math.abs((j + 0.5) * tile - field.t) <= field.span + 1.5 * tile
        )
          peak = Math.max(peak, field.height)
      maxima[slot] = peak
      tiles[slot] = key
    }
    return maxima[slot]
  }
  // At each grid line (including s+t diagonals), height along a straight
  // path changes slope. Solve on each plane even when both ends are clear.
  function sweep(s, t, y, ds, dt, dy) {
    if (Math.abs(ds) <= tile && Math.abs(dt) <= tile && Math.min(y, y + dy) > localPeak(s, t))
      return Infinity
    let gap = y - triangle(s, t)
    if (gap <= 0) return 0
    let padHit = Infinity
    for (const pad of fields)
      if (Math.min(y, y + dy) <= pad.height) padHit = Math.min(padHit, slab(pad, s, t, y, ds, dt, dy))
    const limit = Math.min(1, padHit)
    let x = next(s, ds, step),
      z = next(t, dt, step),
      diag = next(s + t, ds + dt, step)
    let u = 0
    while (u < limit) {
      const v = Math.min(x, z, diag, limit)
      const end = y + dy * v - triangle(s + ds * v, t + dt * v)
      if (end <= 0) return u + ((v - u) * gap) / (gap - end)
      if (v === limit) break
      if (v === x) x += step / Math.abs(ds)
      if (v === z) z += step / Math.abs(dt)
      if (v === diag) diag += step / Math.abs(ds + dt)
      gap = end
      u = v
    }
    return padHit
  }

  // Bound a whole 96 m chart square, padded by half the length of the
  // ship, the outer terrain posts and more than a full 20× tick.
  let previousS, previousT, high
  function nearby(s, t) {
    // These are physical distances. Both are multiples of 3 m and
    // 12 m and cover 125 m of hull plus the fastest compressed tick.
    const size = 96,
      pad = 156
    const a = size * Math.floor(s / size),
      b = size * Math.floor(t / size)
    if (previousS === a && previousT === b) return high
    previousS = a
    previousT = b
    const l = a - pad,
      r = a + size + pad,
      n = b - pad,
      f = b + size + pad
    high = -Infinity
    if (ceiling) high = ceiling(l, n, r, f)
    else
      for (let x = l; x <= r; x += step)
        for (let z = n; z <= f; z += step) high = Math.max(high, post(x / step, z / step))
    for (const p of fields)
      if (l <= p.s + p.half && r >= p.s - p.half && n <= p.t + p.span && f >= p.t - p.span)
        high = Math.max(high, p.height)
    return high
  }

  function sample(s, t) {
    const altitude = height(s, t)
    const wet = waterline?.(s, t) < 0
    const slopeS = (height(s + 2, t) - height(s - 2, t)) / 4
    const slopeT = (height(s, t + 2) - height(s, t - 2)) / 4
    return { s, t, altitude, wet, slopeS, slopeT }
  }
  return { height, sweep, sample, nearby }
}
