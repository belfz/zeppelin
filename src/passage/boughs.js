import * as T from 'three'

// One static model in units of crown diameter and height for each of the
// four cells on the survey. Each leaf spray wraps around a bent branch.
export function boughs(form) {
  const pos = [],
    prints = [],
    index = []
  const point = (x, y, z, u, v, kind) => {
    prints.push(u, v, kind)
    pos.push(x, y, z)
    return pos.length / 3 - 1
  }
  const quad = (a, b, c, d) => index.push(a, b, c, a, c, d)
  const deciduous = form === 3
  const aspect = [0.393, 0.492, 0.566, 0.818][form]
  const spin = Math.PI * 2
  let seed = 9377 + form * 121
  const sample = () => (seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0) / 4294967296

  // A buried root flare and a shaft tapering into the last whorl.
  const sides = 7,
    lean = deciduous ? 0.061 : 0.014
  const bole = (y) => lean * Math.sin(y * 4)
  const sections = [
    [-0.24, 0.037],
    [0, 0.034],
    [0.073, 0.021],
    [0.29, 0.018],
    [0.63, 0.011],
    [deciduous ? 0.79 : 0.965, 0.003],
  ]
  let last
  for (const [y, r] of sections) {
    const row = pos.length / 3
    for (let i = 0; i < sides; i++) {
      const a = (i * spin) / sides
      const w = r * (1 + 0.18 * Math.cos(3 * a))
      point(bole(y) + w * Math.cos(a), y, w * Math.sin(a), Math.cos(a), Math.sin(a), 2)
      if (last !== undefined) {
        const j = (i + 1) % sides
        quad(last + i, row + i, row + j, last + j)
      }
    }
    last = row
  }

  // A triangular tapered limb. The trunk and these forks are opaque,
  // including in the space between overlapping sprays.
  function limb(a, y, r, dy, width, x = bole(y), z = 0) {
    const co = Math.cos(a),
      si = Math.sin(a)
    const b = pos.length / 3
    for (let i = 0; i < 3; i++) {
      const u = Math.cos((i * spin) / 3),
        v = Math.sin((i * spin) / 3)
      point(x - si * width * u, y + v * width * aspect, z + co * width * u, -si * u, co * u, 2)
    }
    point(x + co * r, y + dy, z + si * r, co, si, 2)
    for (let i = 0; i < 3; i++) index.push(b + i, b + 3, b + ((i + 1) % 3))
  }

  function spray(a, root, x, y, len, rise, radius, drop, light) {
    const co = Math.cos(a),
      si = Math.sin(a)
    const start = pos.length / 3
    const cross = [-1, 0, 1]
    const skew = sample() * 0.74 - 0.37
    // Each side of the branch hangs at a different angle.
    const roll = 0.47 * Math.sin(a * 13 + y * 96)
    for (const u of [0, 0.5, 1]) {
      const d = x + len * u
      const crest = y + rise * u - drop * u * (1 - u) * (0.58 + roll)
      for (const v of cross) {
        const span = radius * (v * (1 + skew * v) * (1 - 0.25 * u) + u * roll * 0.24)
        const h = crest - drop * (Math.abs(v) * (0.72 + 0.45 * u) + roll * v)
        point(
          root + co * d - si * span,
          h,
          si * d + co * span,
          u,
          0.5 + 0.5 * v,
          light - 0.12 * Math.abs(v),
        )
      }
    }
    const n = cross.length
    for (let i = 0; i < 2; i++)
      for (let k = 0; k < n - 1; k++) {
        const j = start + i * n + k
        quad(j, j + 1, j + 1 + n, j + n)
      }
  }

  if (!deciduous) {
    const base = [0.237, 0.289, 0.37][form],
      rings = 12 - form
    for (let j = 0; j < rings; j++) {
      const t = j / rings,
        z = base + (0.947 - base) * t
      const width = 0.016 + 0.385 * Math.pow(1 - t, [0.86, 0.62, 0.75][form])
      for (let b = 0; b < 6; b++) {
        const a = 2.4 * j + (b * spin) / 6 + 0.66 * (sample() - 0.5)
        const len = width * (0.68 + 0.46 * sample())
        const y = z + (0.12 - 0.079 * t) * (sample() - 0.5)
        const dy = len * aspect * (-0.39 + 0.084 * form + 0.545 * sample() + 0.158 * t)
        const radius = len * (0.65 + 0.255 * sample())
        const drop = radius * aspect * (0.407 + 0.56 * sample()) + 0.027 * t
        if (j < 5) limb(a, y, 0.66 * len, dy * 0.66 - drop * 0.22, 0.0095)
        spray(a, bole(y), 0, y, len, dy, radius, drop, 0.61 + 0.59 * sample())
      }
    }
    // A leader and the dry lower branches under the living canopy.
    for (let b = 0; b < 5; b++) {
      const a = (b * spin) / 5
      spray(a, bole(0.91), 0, 0.91, 0.044, 0.078, 0.039, 0.036, 0.99)
      limb(a, 0.124 + sample() * 0.083, 0.08 + 0.056 * sample(), -0.017, 0.008)
    }
  } else {
    // Split leaders support round clusters of leaves at different depths.
    function cluster(x, y, z, r, h, light, a, tilt) {
      const centre = pos.length / 3
      const c = Math.cos(a),
        s = Math.sin(a),
        u = Math.cos(tilt),
        v = Math.sin(tilt)
      for (let i = -1; i <= 1; i++)
        for (let j = -1; j <= 1; j++) {
          const convex = 0.38 - 0.37 * (i * i + j * j)
          const f = r * (u * convex - v * j)
          point(
            x + c * f + s * r * i,
            y + h * (v * convex + u * j),
            z + s * f - c * r * i,
            0.5 + 0.5 * i,
            0.5 + 0.5 * j,
            light + 0.15 * j + 0.35 * convex,
          )
        }
      for (const k of [0, 1, 3, 4]) {
        const b = centre + k
        quad(b, b + 3, b + 4, b + 1)
      }
    }
    for (let j = 0; j < 12; j++) {
      const a = 2.4 * j + 0.47 * sample()
      const h = 0.317 + (0.412 * j) / 11
      const r = 0.237 * Math.sqrt(1 - ((h - 0.58) / 0.36) ** 2) * (0.78 + 0.36 * sample())
      const y = 0.178 + 0.14 * sample()
      const root = bole(y)
      const x = root + r * Math.cos(a),
        z = r * Math.sin(a)
      limb(a, y, r, h - y, 0.018)
      for (let b = 0; b < 5; b++) {
        const angle = a + 1.57 * b + 0.6 * sample()
        const len = 0.152 + 0.068 * sample()
        const radius = 0.047 + 0.068 * sample()
        const rise = 0.23 * sample() - 0.118
        const reach = 0.043 + 0.054 * sample()
        const cx = x + radius * Math.cos(angle),
          cz = z + radius * Math.sin(angle)
        limb(angle, h, radius, reach, 0.009, x, z)
        cluster(
          cx,
          h + reach + rise * 0.28,
          cz,
          len,
          0.122 + 0.043 * sample(),
          0.85 + 0.22 * sample(),
          angle,
          0.16 + sample() * 1.23,
        )
      }
    }
    for (let j = 0; j < 4; j++) {
      const a = j * 1.57
      cluster(0.097 * Math.cos(a), 0.829, 0.097 * Math.sin(a), 0.171, 0.116, 1.05, a, 0.841)
    }
  }
  const geo = new T.InstancedBufferGeometry()
  geo.setIndex(index)
  geo.setAttribute('position', new T.Float32BufferAttribute(pos, 3))
  geo.setAttribute('spray', new T.Float32BufferAttribute(prints, 3))
  geo.computeVertexNormals()
  geo.instanceCount = 0
  return geo
}
