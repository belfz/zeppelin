import hedges from './hedges.json' with { type: 'json' }

// The same bilinear, repeating noise as the landscape sampler, in metres.
// Evaluate it only when laying out the orchard rows, never during flight.
export function grain(bytes, s, t, scale, channel) {
  const x = s / scale - 0.5,
    y = t / scale - 0.5
  const a = Math.floor(x),
    b = Math.floor(y),
    u = x - a,
    v = y - b
  const left = (a & 511) * 4 + channel,
    right = ((a + 1) & 511) * 4 + channel
  const lower = (b & 511) * 2048,
    upper = ((b + 1) & 511) * 2048
  return (
    ((bytes[lower + left] * (1 - u) + bytes[lower + right] * u) * (1 - v) +
      (bytes[upper + left] * (1 - u) + bytes[upper + right] * u) * v) /
    255
  )
}

// Invert the pasture warp to follow a real hedge. This is separate from
// the settlement random stream. The same row reappears after loading.
export function locate(bytes, x, y) {
  let s = 0.96 * x - 0.28 * y,
    t = 0.28 * x + 0.96 * y
  for (let i = 0; i < 5; i++) {
    const a = grain(bytes, s, t, 1340, 0),
      b = grain(bytes, s, t, 1340, 1)
    const f = s + 270 * a,
      g = t + 270 * b
    const q = grain(bytes, f, g, 240, 1)
    const m = s + grain(bytes, f, g, 240, 0) * 24,
      n = t + q * 24
    const u = x - a * 391 - q * 39 - (grain(bytes, m, n, 37, 0) - 0.5) * 2.1
    const v = y - b * 391 - grain(bytes, f, g, 240, 2) * 39 - (grain(bytes, m, n, 37, 1) - 0.5) * 2.1
    s = 0.96 * u - 0.28 * v
    t = 0.28 * u + 0.96 * v
  }
  return { s, t }
}

export function fruitTrees(origin, across, bytes, plots, relief, plant) {
  const u = Math.floor((origin * 0.96 + across * 0.28) / 4096)
  const v = Math.floor((across * 0.96 - origin * 0.28) / 4096)
  for (let x = u - 2; x <= u + 2; x++) {
    for (let y = v - 2; y <= v + 2; y++) {
      for (const [a, b, c, d] of hedges) {
        const seed = x * 7 + y * 13 + b + c
        if ((seed & 3) > 1) continue
        // The image rows run down the sheet. The texture rows run up.
        const sx = x * 4096 + a,
          sy = (y + 1) * 4096 - b
        if (
          Math.abs(sx * 0.96 - sy * 0.28 - origin) > 7200 ||
          Math.abs(sx * 0.28 + sy * 0.96 - across) > 4400
        )
          continue
        for (let i = 0; i < 10; i++) {
          const along = 0.13 + 0.028 * (seed & 7) + i * 0.049
          const { s, t } = locate(bytes, sx + (c - a) * along, sy - (d - b) * along)
          if (Math.abs(s - origin) > 5950 || Math.abs(t - across) > 3210) continue
          const height = relief.elevation(s, t)
          if (
            height > 1280 ||
            Math.abs(height - relief.elevation(s + 24, t + 12)) > 3.1 ||
            relief.waterline(s, t) < 168
          )
            continue
          if (
            plots.some(
              ({ elements: p }) => Math.abs(p[12] - origin + s) < 292 && Math.abs(t + p[14]) < 292,
            )
          )
            continue
          const k = Math.cos(seed * 13 + i * 19.86)
          const h = 7.8 + 3.1 * k
          plant(2, s, t, h * 0.846, h, h * 0.796, k * 2.7, k > 0.2 ? 0x6a8030 : 0x507427)
        }
      }
    }
  }
}
