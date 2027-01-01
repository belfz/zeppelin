import { Vector3 } from 'three'
import { metalwork } from './metalwork.js'

const silver = 0xc3d3d4, dark = 0x142935, brass = 0xf1ba67, bronze = 0xc27d44
const teal = 0x167d82, slate = 0x344953
const mix = (a, b, t) => a + (b - a) * t

// Keep the enamel's relief and roughness. Refinish only the coloured skins
// and tapes, including the separate hinged meshes. The pilot, rigging,
// roundels and equipment keep their own original materials.
export function frameFinish(light, copies) {
  return (base) => {
    const tape = base.name === 'Lark • rib tape'
    if (!tape && base.name !== 'Lark • racing vermilion') return
    if (!copies.has(base)) {
      const m = base.clone()
      m.onBeforeCompile = base.onBeforeCompile
      m.customProgramCacheKey = base.customProgramCacheKey
      m.map = null
      m.color.setHex(tape ? (light ? 0x91c9c4 : 0x152931) : (light ? teal : slate))
      copies.set(base, m)
    }
    return copies.get(base)
  }
}

// Same local loft, camber and dihedral as scripts/scout.py. Coordinates
// relative to the moving airframe, with +Z to port. Stop well short of
// the tail rigging, the back of the cockpit and both aileron hinges.
const stations = [
  [-1.46, 0.563, 0.55, 0], [-0.86, 0.55, 0.556, 0], [-0.36, 0.51, 0.525, 0],
  [0, 0.486, 0.5, 0.005], [0.38, 0.458, 0.47, 0.01], [0.91, 0.395, 0.412, 0.03],
  [1.2, 0.36, 0.38, 0.04], [2.6, 0.19, 0.207, 0.097],
]
function body(x, angle, side, d) {
  const i = stations.findIndex(([end]) => x <= end)
  const a = stations[i - 1], b = stations[i]
  const t = (x - a[0]) / (b[0] - a[0])
  const radius = mix(a[1], b[1], t) + d
  const height = mix(a[2], b[2], t) + d
  return [x, mix(a[3], b[3], t) + height * Math.sin(angle), side * radius * Math.cos(angle)]
}

function wing(upper, side, top, z, u, d) {
  const r = z / (upper ? 3.87 : 3.39)
  const chord = upper ? 1.29 : 1.12
  const middle = (upper ? -0.79 : -0.31) + chord * 0.093 * r ** 2
  const width = chord * Math.sqrt(1 - r ** 10)
  const camber = 0.025 * Math.sin(Math.PI * u) * (0.7 - u)
  const thickness = 0.13 * Math.sqrt(u) * (1 - u) + 0.002 * u
  return [
    middle + width * (u - 0.5),
    (upper ? 1.012 : -0.34) + z * 0.043 + width * (camber + top * thickness) + top * d,
    side * z,
  ]
}

// Nine rocker bays. A light cowling opens into raised cooling gills.
// The heavy build has a return flange and a band of lap-jointed scales.
function cowl(j, light) {
  for (let i = 0; i < 9; i++) {
    const at = (u, v, d = 0) => {
      const angle = ((i + v - 0.5) * 2 * Math.PI) / 9
      const r = 0.623 + d
      return [-1.875 + 0.46 * u, r * Math.cos(angle), r * Math.sin(angle)]
    }
    if (light) {
      for (const edge of [0.17, 0.83])
        j.bead((t) => at(0.1 + t * 0.82, edge, 0.004), 0.006, bronze)
      for (let k = 0; k < 4; k++) {
        const vent = (u, v, d) => at(0.13 + k * 0.195 + u * 0.17, 0.18 + v * 0.64, d)
        j.sheet((u, v) => vent(u, v, 0.002), dark, 2, 6)
        j.sheet((u, v) => vent(0.8 * u, v, 0.006 + 0.038 * u * Math.sin(Math.PI * v)),
          silver, 3, 10, 'alloy')
      }
    } else {
      j.plate(at, 0.041, i % 2 ? 0x435762 : 0x3e505b, 10, 12)
      for (const u of [0.18, 0.82]) for (const v of [0.17, 0.83])
        j.stud(at(u, v, 0.04), at(u, v, 0.055), 0.013, brass)
      j.bead((v) => at(0.07, v, 0.032), 0.021, bronze)
    }
  }
}

function truss(j, side, from, to, cells) {
  const at = (u, v, d = 0) => body(mix(from, to, u), mix(-0.41, 0.49, v), side, d)
  j.sheet((u, v) => at(u, v, 0.01), 0x123438, cells * 3, 10)
  for (const v of [0, 1]) j.bead((u) => at(u, v, 0.025), 0.014, silver, cells * 3)
  for (let i = 0; i <= cells; i++) {
    const u = i / cells
    if (i < cells) {
      j.bead((t) => at(u + t / cells, i % 2 ? 1 - t : t, 0.03), 0.012, silver)
      // Fine tension wire behind each compression strut.
      j.bead((t) => at(u + t / cells, i % 2 ? t : 1 - t, 0.014), 0.003, bronze)
    }
    if (i === 0 || i === cells) j.bead((v) => at(u, v, 0.022), 0.012, silver)
    j.stud(at(u, i % 2, 0.023), at(u, i % 2, 0.051), 0.019, brass)
  }
}

function cheeks(j, side) {
  j.sheet((u, v) => body(mix(-1.23, 2.32, u), mix(-0.19, 0.4, v), side, 0.008), dark, 40, 8)
  for (const [a, b, bottom, top] of [
    [-1.24, -0.92, -0.24, 0.44], [-0.91, -0.51, -0.24, 0.44], [-0.5, -0.05, -0.36, 0.55],
    [-0.04, 0.43, -0.49, 0.72], [0.44, 0.92, -0.69, 0.72], [0.93, 1.47, -0.81, 0.8],
    [1.48, 1.93, -0.68, 0.64], [1.94, 2.33, -0.55, 0.52],
  ]) {
    const at = (u, v, d) => body(mix(a, b, u), mix(bottom, top, v), side, 0.01 + d)
    j.plate(at, 0.04, a < 0 ? 0x546774 : 0x233541, 10, 12)
    for (const u of [0.16, 0.84]) for (const v of [0.17, 0.5, 0.83])
      j.stud(at(u, v, 0.039), at(u, v, 0.053), 0.011, silver)
  }
  j.bead((u) => body(mix(-1.24, 2.33, u), 0.23, side, 0.05), 0.009, bronze, 36)
}

function spar(j, upper, side, light) {
  const span = upper ? 3.87 : 3.39
  for (const top of [-1, 1]) {
    const at = (z, u, d = 0) => wing(upper, side, top, z, u, d)
    if (light) {
      // Separate slat with polished stays. Keep star and tip light clear.
      for (const [a, b] of [[0.43, 0.71], [1.29, 2.25], [2.33, span * 0.89]]) {
        j.sheet((u, v) => {
          const p = at(mix(a, b, u), 0.07 * v, 0.016 * v)
          p[0] -= 0.051 * (1 - v)
          return p
        }, silver, 10, 8, 'alloy')
        for (const z of [a + 0.06, b - 0.06])
          j.stud(at(z, 0.026), at(z, 0.026, 0.024), 0.01, brass)
      }
      for (let i = 1; i < 12; i++) {
        const z = i * span / 13
        if (z < 1.3 || Math.abs(z - 2.68) < 0.41) continue
        j.bead((t) => at(z, 0.085 + 0.51 * t, 0.008), 0.008, silver)
      }
    } else {
      // Reinforced leading edge and wing-root boxes follow the changing
      // chord of the two planes, clear of the control-surface gap.
      for (const [a, b, end] of [
        [0.43, 0.78, 0.57], [0.79, 1.23, 0.54], [1.24, 1.73, 0.42],
        [1.74, 2.24, 0.32], [2.25, 2.81, 0.056], [2.82, span * 0.92, 0.056],
      ]) {
        const patch = (u, v, d) => at(mix(a, b, u), v * end, 0.007 + d)
        j.plate(patch, 0.017, end < 0.1 ? bronze : 0x52636c, 10, 14)
        for (const u of [0.17, 0.5, 0.83])
          j.stud(patch(u, 0.83, 0.016), patch(u, 0.83, 0.029), 0.01, brass)
        j.bead((u) => patch(u, 0.14, 0.018), 0.01, bronze)
      }
    }
  }
}

export function larkFrame(light) {
  const j = metalwork(light ? 'Lark_light_frame' : 'Lark_armoured_frame')
  cowl(j, light)
  for (const side of [-1, 1]) {
    if (light) {
      truss(j, side, 0.04, 0.91, 4)
      truss(j, side, 0.96, 2.33, 6)
    } else cheeks(j, side)
    for (const upper of [false, true]) spar(j, upper, side, light)
    for (const x of [-1.24, -0.624]) {
      const a = new Vector3(x, 1.13, side * 2.79)
      const b = new Vector3(x + 0.43, -0.223, side * 2.66)
      const at = (t) => new Vector3().lerpVectors(a, b, t).toArray()
      // Lower the rear collar clear of the upper aileron's full sweep.
      for (const end of [x === -0.624 ? 0.285 : 0.11, 0.89]) {
        const d = light ? 0.036 : 0.077
        j.rod(at(end - d), at(end + d), light ? 0.052 : 0.065, light ? silver : slate)
        for (const t of [end - d, end + d])
          j.rod(at(t - 0.009), at(t + 0.009), light ? 0.055 : 0.069, brass)
      }
    }
  }
  return j.finish()
}
