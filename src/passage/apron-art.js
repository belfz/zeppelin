import { LatheGeometry, Quaternion, Vector2, Vector3 } from 'three'
import lines from '../../model/lines.json' with { type: 'json' }
import { apron } from './apron.js'
import { railBrass as brass } from './rail-light.js'
import { berthHeight } from './mooring.js'

// All the fittings share the yard's instanced ironwork and glass. Local
// +z points out from the passenger stair, toward the port edge of the pad.
const amber = 0xe7a735,
  ivory = 0xf6e8c3,
  green = 0x226960,
  iron = 0x2a4145,
  wire = 0x73684e,
  red = 0xb24e32
const floor = apron.surface
const across = new Vector3(1, 0, 0)
const crown = new LatheGeometry(
  [
    [0.052, 0],
    [0.054, 0.007],
    [0.041, 0.016],
    [0.018, 0.022],
    [0, 0.022],
  ].map(([r, h]) => new Vector2(r, h)),
  12,
)

// The pilot car wheel and the tail wheel are at different heights on
// the Blender rig. The two screw jacks meet the tread of each tyre.
function cradle({ box, rod }, x, axle) {
  const top = berthHeight + axle - lines.tyre
  for (const s of [-1, 1]) {
    const z = s * 0.43
    box(x, floor + 0.125, z, 1.99, 0.17, 0.19, iron)
    box(x, top - 0.095, z, 1.62, 0.15, 0.13, green)
    for (const d of [-1, 1]) {
      const end = x + d * 0.89
      rod([end, floor, z], [end, floor + 0.095, z], 0.145, iron)
      rod([end, floor + 0.16, z], [end, floor + 0.27, z], 0.091, brass)
      rod([x + d * 0.72, floor + 0.18, z], [x - d * 0.59, top - 0.096, z], 0.059, amber)
      const hinge = x + d * 0.59
      rod([hinge, top - 0.1, z], [hinge, top - 0.1, s * 0.53], 0.051, brass)
    }
    box(x + 0.57 * s, top + 0.093, 0, 0.225, 0.204, 0.81, 0x935028)
    box(x + 0.57 * s, top + 0.155, 0, 0.235, 0.043, 0.83, ivory)
  }
  box(x, floor + 0.14, 0, 1.62, 0.12, 0.73, green)
  box(x, top - 0.06, 0, 1.54, 0.12, 0.81, 0x816143)
  rod([x, floor + 0.18, 0], [x, top * 0.55, 0], 0.219, iron)
  rod([x, top * 0.55, 0], [x, top - 0.12, 0], 0.129, brass)
}

// Bronze bezels and a guard just clear of the glass.
export function edgeLamp({ box, rod, lamp }, x, z, amberSide) {
  const span = 2 * apron.lamps.radius
  box(x, -0.247, z, span, 0.055, span, iron)
  box(x, -0.137, z, span - 0.092, 0.18, span - 0.092, green)
  box(x, -0.045, z, span - 0.03, 0.03, span - 0.03, iron)
  box(x, -0.021, z, span - 0.08, 0.02, span - 0.08, green)
  rod([x, -0.02, z], [x, 0.073, z], 0.52, iron)
  rod([x, 0.073, z], [x, 0.117, z], 0.45, brass)
  lamp(x, 0.142, z, 0.36, amberSide ? 0xffc674 : 0x9bffdf)
  for (let j = 0; j < 4; j++) {
    const angle = (j * Math.PI) / 2 + Math.PI / 4
    const u = Math.cos(angle),
      v = Math.sin(angle)
    const post = (r, y) => [x + u * r, y, z + v * r]
    rod(post(0.39, 0.12), post(0.39, 0.34), 0.019, iron)
    rod(post(0.39, 0.34), post(0.15, 0.52), 0.019, iron)
    rod(post(0.77, -0.012), post(0.77, 0.011), 0.072, iron)
    rod(post(0.77, 0.011), post(0.77, 0.036), 0.051, brass)
  }
  rod([x, 0.48, z], [x, 0.534, z], 0.18, iron)
  rod([x, 0.522, z], [x, 0.56, z], 0.096, brass)
}

function cordon({ box, rod, tube, lamp }, zone, warning = false) {
  const [a, b, near, far] = zone
  const ends = [
    [a, -near],
    [b, -near],
    [b, -far],
    [a, -far],
  ]
  const paint = warning ? red : green
  const h = floor + (warning ? 0.78 : 0.96)
  for (let i = 0; i < 4; i++) {
    const [x0, z0] = ends[i],
      [x1, z1] = ends[(i + 1) % 4]
    const len = Math.hypot(x1 - x0, z1 - z0)
    const n = Math.ceil(len / (warning ? 3.9 : 8.5))
    const dx = (x1 - x0) / n,
      dz = (z1 - z0) / n
    const width = warning ? 0.1 : 0.17
    box(
      (x0 + x1) / 2,
      floor + 0.006,
      (z0 + z1) / 2,
      dx ? len : width,
      0.012,
      dz ? len : width,
      warning ? amber : ivory,
    )
    for (let j = 0; j < n; j++) {
      const x = x0 + j * dx,
        z = z0 + j * dz
      rod([x, floor, z], [x, floor + 0.1, z], 0.19, iron)
      rod([x, floor + 0.1, z], [x, h + 0.1, z], 0.061, paint)
      rod([x, h - 0.31, z], [x, h - 0.17, z], 0.068, ivory)
      rod([x, h - 0.044, z], [x, h + 0.044, z], 0.081, brass)
      if (!warning && j % 3 === 0) lamp(x, h + 0.13, z, 0.077, 0xffcf82)
      const point = (t) => [x + t * dx, h - 4 * t * (1 - t) * (warning ? 0.095 : 0.23), z + t * dz]
      for (let k = 0; k < 4; k++) tube(point(k / 4), point((k + 1) / 4), 0.019, wire)
      if (warning) {
        for (let k = -1; k <= 1; k++) {
          const t = 0.5 + 0.14 * k
          box(
            x + t * dx,
            floor + 0.018,
            z + t * dz,
            dx ? 0.11 : 0.31,
            0.011,
            dz ? 0.11 : 0.31,
            iron,
            0.51,
          )
        }
      }
    }
  }
}

export function fieldBoundary(kit) {
  cordon(kit, apron.bounds)
  cordon(kit, apron.mast, true)
  cordon(kit, apron.freight, true)
}

export function boardingRamp(kit) {
  const { box, rod, tube, lamp, place } = kit
  const [a, b, foot, head] = apron.ramp
  const [left, right] = apron.platform
  const centre = (a + b) / 2
  const width = b - a,
    run = head - foot
  const angle = new Quaternion().setFromAxisAngle(across, Math.atan2(-floor, run))
  const length = Math.hypot(floor, run)
  // The boarding planks are 27 cm above the concrete. A ribbed tread
  // and a continuous brass handrail mark that last short descent.
  box(centre, floor / 2 - 0.064, -head + run / 2, width, 0.124, length, iron, angle)
  for (let i = 0; i < 16; i++) {
    const t = (i + 0.5) / 16
    for (const dz of [-0.048, 0.048]) {
      box(
        centre,
        floor * (t + dz / run) + 0.009,
        -head + t * run + dz,
        width - 0.27,
        0.007,
        0.018,
        i === 0 || i === 15 ? brass : 0x9ba5a0,
        angle,
      )
    }
    box(
      centre,
      floor * t,
      -head + t * run,
      width - 0.21,
      0.015,
      length / 16 - 0.009,
      i === 0 || i === 15 ? amber : 0x697778,
      angle,
    )
  }
  function rail(x0, z0, h0, x1, z1, h1, n, start = 1) {
    // Neighbouring runs share their corner posts.
    for (let i = start; i <= n; i++) {
      const t = i / n,
        x = x0 + t * (x1 - x0),
        z = z0 + t * (z1 - z0),
        h = h0 + t * (h1 - h0)
      rod([x, h - 0.04, z], [x, h + 0.98, z], 0.034, green)
      rod([x, h, z], [x, h + 0.026, z], 0.092, iron)
      rod([x, h + 0.026, z], [x, h + 0.046, z], 0.078, brass)
      for (const k of [0.046, 0.89]) rod([x, h + k, z], [x, h + k + 0.064, z], 0.054, brass)
      for (const k of [0.26, 0.56]) rod([x, h + k - 0.034, z], [x, h + k + 0.034, z], 0.043, green)
      rod([x, h + 0.928, z], [x, h + 1.03, z], 0.052, brass)
      place(crown, x, h + 1.03, z, 1, 1, 1, brass)
      rod([x, h + 0.938, z], [x, h + 0.948, z], 0.055, iron)
    }
    for (const k of [0.26, 0.56, 0.98])
      tube([x0, h0 + k, z0], [x1, h1 + k, z1], k > 0.8 ? 0.047 : 0.018, k > 0.8 ? brass : ivory)
  }
  for (const s of [-1, 1]) {
    const x = centre + s * width * 0.5
    const edge = (s < 0 ? left : right) - s * 0.05
    const gate = centre + s * 0.93
    box(x, floor / 2, -head + run / 2, 0.135, 0.077, length + 0.07, amber, angle)
    rail(gate, 8.79, 0, edge, 8.79, 0, 2, 0)
    rail(edge, 8.79, 0, edge, -head, 0, 4)
    rail(edge, -head, 0, x, -head, 0, 2)
    rail(x, -head, 0, x, -foot, floor, 2)
    // Paired green lanterns are visible from either end of the apron.
    const z = -head,
      px = x + s * 0.22
    rod([px, 0, z], [px, 1.76, z], 0.064, iron)
    for (const h of [0, 0.12, 1, 1.7]) rod([px, h, z], [px, h + 0.07, z], 0.091, brass)
    for (const h of [1.77, 2.06]) rod([px, h, z], [px, h + 0.055, z], 0.163, iron)
    for (let i = 0; i < 6; i++) {
      const u = px + 0.128 * Math.sin((i * Math.PI) / 3),
        v = z + 0.128 * Math.cos((i * Math.PI) / 3)
      rod([u, 1.79, v], [u, 2.08, v], 0.011, brass)
    }
    lamp(px, 1.941, z, 0.137, 0x88ffdb)
    rod([px, 1.818, z], [px, 1.833, z], 0.154, brass)
    rod([px, 2.042, z], [px, 2.059, z], 0.154, brass)
    rod([px, 2.109, z], [px, 2.123, z], 0.194, green)
    place(crown, px, 2.12, z, 3.42, 3.8, 3.42, green)
    rod([px, 2.187, z], [px, 2.223, z], 0.067, brass)
    place(crown, px, 2.223, z, 1.25, 1.2, 1.25, brass)
    for (const h of [0.18, 1.05]) {
      rod([px, h, z], [px, h + 0.08, z], 0.079, green)
      rod([px, h + 0.08, z], [px, h + 0.095, z], 0.081, brass)
    }
    // Clip a hooded pilot light to every second stanchion on the
    // three ten-tread flights. Keep the clear width between the rails.
    for (let i = 2; i < 30; i += 4) {
      const u = centre + s * 0.77
      const v = 1.6 + i * 0.24
      const h = 5.4 - i * 0.18 + 0.48
      rod([u, h - 0.09, v], [u, h - 0.046, v], 0.07, iron)
      lamp(u, h, v, 0.055, 0xffd691)
      rod([u, h + 0.039, v], [u, h + 0.066, v], 0.092, brass)
      rod([u, h + 0.066, v], [u, h + 0.103, v], 0.064, iron)
    }
  }
  cordon(kit, apron.skid, true)
  cordon(kit, apron.rudder, true)
  for (const [station, axle] of lines.wheels) cradle(kit, station, axle)
}
