import { beltPoint } from './belt.js'
import { metalwork } from './metalwork.js'

const bright = 0xc3cdd0, brass = 0xe9b870, gunmetal = 0x253b43
const pitch = Math.PI / 12

// Backing plates visible to the rifleman on the inside of both opening
// windows. Follow the flat facets of car_lining.glazing, clear of the
// skirting, paired conduits, sash grips and emergency controls.
export function bridgeLiners() {
  const j = metalwork('Control_car_armour')
  for (const side of [-1, 1]) {
    const at = (u, v, d) => {
      const t = 0.17 + 0.54 * v
      const s = 0.045 + 0.91 * u
      return [
        -81 - (5.04 + 0.57 * t) * s * Math.sin(pitch),
        -20.64 + 0.76 * t,
        side * ((1.34 + 0.39 * t) * (1 - s * (1 - Math.cos(pitch))) - 0.003 - d),
      ]
    }
    j.plate(at, 0.018, 0x536771, 12, 8)
    for (const x of [0.072, 0.534]) {
      j.plate((u, v, d) => at(x + 0.394 * u, 0.135 + 0.73 * v, 0.017 + d),
        0.012, gunmetal, 8, 8)
      for (const t of [0.38, 0.62]) {
        j.bead((u) => at(x + 0.045 + 0.304 * u, t, 0.029), 0.006, bright)
        for (const u of [x + 0.045, x + 0.349])
          j.stud(at(u, t, 0.027), at(u, t, 0.04), 0.008, bright)
      }
    }
    for (const u of [0.041, 0.5, 0.959]) for (const v of [0.17, 0.5, 0.83])
      j.stud(at(u, v, 0.017), at(u, v, 0.031), 0.013, brass)
  }
  return j.finish()
}

export function bridgeArmour() {
  const j = metalwork('Wheelhouse_armour')
  // One shoe per window bay. Turn the edges back below the red coach
  // line and keep the open leaves and the landing wheel clear.
  for (let i = 0; i < 24; i++) {
    const p = (u, v, d = 0) => beltPoint((i + u) * pitch, v, 0.014 + d)
    j.sheet((u, v) => p(u, v), 0x15242c)
    j.plate(p, 0.056, i % 2 ? 0x49606a : 0x425963, 16, 12)
    j.plate((u, v, d) => p(0.13 + u * 0.74, 0.22 + 0.56 * v, 0.055 + d),
      0.018, i % 2 ? 0x283e48 : 0x304751, 12, 10)
    // Two swaged ribs in the face. Stop short of the rolled perimeter.
    for (const v of [0.396, 0.604]) {
      j.sheet((s, t) => {
        const crown = Math.sin(Math.PI * t)
        const run = Math.min(1, Math.min(s, 1 - s) * 8)
        return p(0.21 + s * 0.58, v + 0.1 * (t - 0.5), 0.071 + 0.023 * crown * run)
      }, 0x425a64, 10, 4)
    }
    for (const v of [0.035, 0.965]) j.bead((u) => p(u, v, 0.058), 0.014, bright)
    // Narrow fishplates bridge the joints. The solid strap, bronze lip
    // and countersunk fasteners follow the slope down to the chine.
    const width = 0.04 / Math.hypot(1.38 * Math.sin(i * pitch), 0.42 * Math.cos(i * pitch))
    const joint = (u, v, d) => p((2 * u - 1) * width, 0.075 + 0.85 * v, 0.053 + d)
    j.plate(joint, 0.025, gunmetal, 6, 12)
    for (const v of [0.15, 0.5, 0.85])
      j.stud(joint(0.5, v, 0.024), joint(0.5, v, 0.044), 0.017, brass)
    for (const v of [0.145, 0.855]) {
      const count = 2 + Math.round(4 * Math.abs(Math.sin((i + 0.5) * pitch)))
      for (let k = 0; k < count; k++) {
        const u = 0.15 + (0.7 * k) / (count - 1)
        j.stud(p(u, v, 0.052), p(u, v, 0.069), 0.012, bright)
      }
    }
  }
  return j.finish()
}
