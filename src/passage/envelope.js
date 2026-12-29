import lines from '../../model/lines.json' with { type: 'json' }
import { limits, hingeLimits } from './airship.js'
import { clamp, deg, route } from './route.js'

// The Blender loft in airship.py uses these same station radii and
// centred slopes. Use the actual taper at the ends, including the pin.
export function radius(x) {
  const stations = lines.stations
  const slope = (i) => {
    const a = stations[Math.max(0, i - 1)],
      b = stations[Math.min(stations.length - 1, i + 1)]
    return (b[1] - a[1]) / (b[0] - a[0])
  }
  for (let i = 0; i < stations.length - 1; i++) {
    const [u, a] = stations[i],
      [v, b] = stations[i + 1]
    if (x > v) continue
    const t = (x - u) / (v - u)
    return (
      a + (b - a) * t * t * (3 - 2 * t) + (v - u) * t * (1 - t) * ((1 - t) * slope(i) - t * slope(i + 1))
    )
  }
  return 0.16
}

// Metres in the GLB frame, +X aft, +Y up, +Z port. The rigid structure
// gets denser samples around the bow, wheels, nacelles and moving tips.
// Keep the shape renderer-independent so replay and flight agree.
function build() {
  const points = [],
    labels = []
  function add(name, station, height, port) {
    points.push(station - 125, height, port)
    labels.push(name)
  }
  function ring(name, x, r, h = r, y = 0, z = 0, n = 48) {
    for (let i = 0; i < n; i++) {
      const t = (2 * Math.PI * i) / n
      add(name, x, y - h * Math.cos(t), z + r * Math.sin(t))
    }
  }
  ring('Bow pin', 0, 0.25, 0.25, 0, 0, 12)
  ring('Bow', 0.62, 1.64)
  for (const [a, b, spacing] of [
    [1, 5, 0.5],
    [5, 20, 1.5],
    [20, 230, 3],
    [230, 245, 1.5],
    [245, 250.1, 0.5],
  ])
    for (let x = a; x < b; x += spacing)
      ring(x < 60 ? 'Bow' : x > 190 ? 'Stern' : 'Envelope', x, radius(x))

  for (const [y, length, width, drift = 0] of lines.gondola)
    for (let i = 0; i < 24; i++) {
      const t = (2 * Math.PI * i) / 24
      add('Control car', 44 + drift + length * Math.cos(t), y, width * Math.sin(t))
    }
  for (const [x, y] of lines.wheels)
    for (const z of [-0.21, 0.21])
      for (let i = -7; i <= 7; i++) {
        const t = (Math.PI * i) / 14
        add(
          x < 125 ? 'Forward wheel' : 'Aft wheel',
          x + lines.tyre * Math.sin(t),
          y - lines.tyre * Math.cos(t),
          z,
        )
      }
  for (const [x, side, y] of lines.engines)
    for (const sign of [-1, 1]) {
      const name = sign < 0 ? 'Starboard engine' : 'Port engine'
      for (const [dx, w, h] of lines.nacelle) ring(name, x + dx, w, h, y, sign * side, 24)
      // Clearance swept by a six metre airscrew.
      const [dx, , dy] = lines.hub
      ring(name, x + dx, 3, 3, y + dy, sign * side, 36)
    }
  for (const x of [32, 34, 53, 56]) add('Forward keel', x, -radius(x) - 1.2, 0)

  // Four tapered fins and the leaves aft of station 230.5. Sample the
  // leading and trailing edges as well as both sides of the lower fin.
  const breaks = [labels.length]
  for (const moving of [false, true])
    for (const vertical of [true, false]) {
      const start = moving ? lines.hinge : 197,
        end = moving ? 238.7 : lines.hinge
      const steps = Math.ceil(end - start)
      for (let i = 0; i <= steps; i++) {
        const x = start + ((end - start) * i) / steps
        const top =
          14.1 +
          8.45 * Math.sqrt(1 - ((Math.min(x, 214) - 214) / 17) ** 2) -
          Math.max(0, x - 234) ** 2 * 0.69
        const low = 7 - (x - 197) * 0.025
        const base = moving ? Math.min(top, 9.355) : low
        const rows = Math.max(1, Math.ceil((top - base) / 3))
        for (let j = 0; j <= rows; j++) {
          const h = base + ((top - base) * j) / rows,
            u = (h - low) / (top - low)
          const r = 0.06 + 1.48 * Math.sin((Math.PI * (x - 197)) / 42) ** 0.61 * (1 - 0.82 * u ** 1.8)
          for (const z of [-r, r]) {
            if (vertical) {
              add('Upper fin', x, h, z)
              add('Lower fin', x, -h, z)
            } else
              for (const sign of [-1, 1]) add(sign > 0 ? 'Port fin' : 'Starboard fin', x, z, h * sign)
          }
        }
      }
      if (moving) breaks.push(labels.length)
    }
  return { local: Float64Array.from(points), labels, breaks }
}

let shape
export function envelope() {
  const { local, labels, breaks } = (shape ??= build())
  const stationary = 3 * breaks[0],
    elevators = 3 * breaks[1]
  function place(a, out) {
    // Inverse of the terrain root. Undo roll, then pitch, then yaw.
    const yaw = (a.heading - route.course) * deg
    const c = Math.cos(yaw),
      s = Math.sin(yaw)
    const p = Math.cos(a.pitch * deg),
      q = Math.sin(a.pitch * deg)
    const r = Math.cos(a.roll * deg),
      w = Math.sin(a.roll * deg)
    const rudder = hingeLimits.yaw * clamp(a.turn / limits.rudder, -1, 1)
    const lift = hingeLimits.pitch * clamp(a.climb / limits.climb, -1, 1)
    const hinge = lines.hinge - 125
    const cr = Math.cos(rudder),
      sr = Math.sin(rudder),
      ce = Math.cos(lift),
      se = Math.sin(lift)
    for (let i = 0; i < local.length; i += 3) {
      let x = local[i],
        y = local[i + 1],
        z = local[i + 2]
      if (i >= stationary) {
        const arm = x - hinge
        if (i < elevators) {
          x = hinge + cr * arm + sr * z
          z = cr * z - sr * arm
        } else {
          x = hinge + ce * arm - se * y
          y = se * arm + ce * y
        }
      }
      const up = r * y + w * z,
        port = r * z - w * y,
        aft = p * x + q * up
      out[i] = a.s - c * aft + s * port
      out[i + 1] = a.t - s * aft - c * port
      out[i + 2] = a.altitude + p * up - q * x
    }
    return out
  }
  return { place, labels, create: () => new Float64Array(local.length) }
}
