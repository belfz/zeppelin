import * as T from 'three'
import { brass, ebony, enamel, ivory, red, steel } from '../hardware.js'
import { sample } from '../../seed.js'
import { shop, debris } from './timber.js'

const flat = new T.Quaternion().setFromAxisAngle(new T.Vector3(1, 0, 0), Math.PI / 2)
const copper = 0xd38c56,
  nickel = 0xb9c8c9,
  honey = 0xefbc68
function rim(b, x, y, z, r, w, colour) {
  b.paint(new T.TorusGeometry(r, w, 6, 28), [x, y, z], colour, 'alloy', flat)
}
function hub(b, x, y, z, r, c) {
  // A pair of races with open centres and a brass retainer.
  for (const [a, w, tint] of [
    [0.91, 0.083, c],
    [0.54, 0.088, steel],
    [0.73, 0.038, honey],
  ])
    rim(b, x, y, z, a * r, w * r, tint)
  for (let i = 0; i < 14; i++) {
    const a = (2 * Math.PI * i) / 14
    b.paint(
      new T.SphereGeometry(r * 0.125, 8, 6),
      [x + r * 0.73 * Math.cos(a), y + 0.025 * r, z + r * 0.73 * Math.sin(a)],
      nickel,
      'alloy',
    )
  }
}
function bolt(b, x, y, z) {
  b.rod([x, y, z], [x + 0.14, y, z - 0.11], 0.021, steel)
  b.rod([x, y, z], [x + 0.031, y, z - 0.025], 0.045, nickel, 'alloy', 6)
  for (let j = 0; j < 5; j++) {
    const k = 0.74 + 0.058 * j
    b.rod([x + 0.14 * k, y, z - 0.11 * k], [x + 0.14 * k + 0.004, y, z - 0.11 * k - 0.003], 0.023, brass)
  }
}
function glass(b, x, y, z, r) {
  // A lacquered field scope with stepped objective, knurled focus collar
  // and a recessed green lens. Its axis lies along the floor, toward +Z.
  for (const [a, h, w, c] of [
    [-1.6, 1.3, 0.45, ebony],
    [-1.85, 0.13, 0.61, honey],
    [-1.1, 0.38, 0.55, copper],
    [0, 2.1, 0.72, brass],
    [0, 1.25, 0.78, ebony],
    [0.82, 0.15, 0.82, honey],
    [1.24, 0.78, 1, brass],
    [1.66, 0.08, 1.05, honey],
    [1.72, 0.045, 0.88, ebony],
    [1.76, 0.04, 0.74, 0x296477],
  ]) {
    b.disc(x, y, z + a * r, w * r, h * r, c, c === ebony ? 'grip' : 'alloy', 28)
  }
  for (const a of [-0.6, -0.49, 0.47, 0.59, 1.37, 1.48])
    b.ring([x, y, z + a * r], (a > 1 ? 1 : 0.78) * r, 0.032 * r, honey)
  b.cap([x - 0.25 * r, y + 0.26 * r, z + 1.764 * r], r * 0.12, 0x83d2d7, 'paint')
}
function bottle(b, x, y, z, h, clinic) {
  const scale = h / 0.31
  function section(y0, y1, r, c, kind = 'paint') {
    b.rod([x, y + scale * y0, z], [x, y + scale * y1, z], r * scale, c, kind, 18)
  }
  section(0.003, 0.229, 0.092, clinic ? 0x704132 : enamel)
  section(0.025, 0.205, 0.094, ivory, 'grip')
  if (clinic) {
    section(0.225, 0.247, 0.078, copper)
    section(0.246, 0.287, 0.045, 0x582e1d)
    section(0.266, 0.31, 0.053, honey, 'alloy')
    b.box([x, y + 0.12 * scale, z + 0.092 * scale], [0.105 * scale, 0.033 * scale, 0.012], red)
    b.box([x, y + 0.12 * scale, z + 0.094 * scale], [0.036 * scale, 0.11 * scale, 0.012], red)
  } else {
    for (const t of [0.003, 0.22]) section(t, t + 0.018, 0.099, steel, 'alloy')
    for (const t of [0.055, 0.172]) section(t, t + 0.021, 0.095, red)
    rim(b, x, y + 0.237 * scale, z, 0.074 * scale, 0.005, brass)
    b.cap([x, y + 0.124 * scale, z + 0.092 * scale], 0.037 * scale, 0xc96a32)
  }
}
function letters(b, x, y, z, turn) {
  const tilt = [0, turn, 0]
  for (let j = 0; j < 5; j++)
    b.box([x, y + 0.012 + j * 0.013, z], [0.31, 0.012, 0.218], j % 2 ? 0xd4b485 : ivory, 'grip', 0.002, [
      0,
      turn + j * 0.018,
      0,
    ])
  for (const side of [-1, 1]) {
    const a = new T.Vector3(0.134 * side, 0.066, -0.09).applyEuler(new T.Euler(...tilt))
    b.rod([x + a.x, y + a.y, z + a.z], [x, y + 0.066, z + 0.016], 0.0035, brass, 'grip', 5)
  }
  b.box([x, y + 0.034, z], [0.013, 0.071, 0.224], 0x95602e, 'grip', 0.002, tilt)
  b.box([x, y + 0.034, z], [0.322, 0.071, 0.012], 0xb08445, 'grip', 0.002, tilt)
  b.rod([x, y + 0.07, z], [x, y + 0.082, z], 0.029, red)
}

// Cargo is visual only. Inventory, collision and trim stay on the
// existing pallet until the normal unloading / parachute operation.
function article(b, key, x, y, z, i) {
  switch (key) {
    case 'machinery':
      return hub(b, x, y + 0.037, z, 0.207 - i * 0.018, i % 2 ? brass : nickel)
    case 'optics':
      return glass(b, x, y + 0.125, z, 0.114 - i * 0.008)
    case 'alpine':
      return letters(b, x, y, z, i * 0.68 - 0.53)
    default:
      return bottle(b, x, y, z, 0.393 - 0.055 * i, key === 'ridge')
  }
}
// Short curls of flax fill the empty space behind the loose cargo.
function packing(b, x, y, z, i) {
  const points = []
  const r = 0.036 + 0.032 * sample(i, 0, 3)
  for (let j = 0; j <= 12; j++) {
    const a = sample(i, 2, 7) * Math.PI * 2 + j * 0.64
    points.push(
      new T.Vector3(
        x + (j - 6) * 0.024,
        y + r * Math.cos(a) + 0.045 * Math.sin(j / 3),
        z + r * Math.sin(a),
      ),
    )
  }
  b.paint(
    new T.TubeGeometry(new T.CatmullRomCurve3(points), 12, 0.008, 3, false),
    [0, 0, 0],
    [0xd9a66a, 0xecc88a, 0xcb8853, 0xf5c779][i % 4],
    'grip',
  )
}
export function stowed(b, key, { sill, front, top, width }) {
  for (let i = 0; i < 52; i++) {
    const rear = i % 3 !== 0
    const x = rear ? (sample(8, i, 4) - 0.5) * 1.5 * width : (i % 2 ? -1 : 1) * (width - 0.145)
    const y = sill + 0.075 + (top - sill - 0.133) * sample(i, 6, 8)
    packing(b, x, y, front - (rear ? 0.324 : 0.195), i)
  }
  for (const side of [-1, 1]) {
    const x = 0.174 * side,
      z = front - 0.193
    if (key === 'machinery') {
      hub(b, x, sill + 0.049, z, 0.16, honey)
      hub(b, x, sill + 0.14, z, 0.152, nickel)
      if (side < 0) {
        hub(b, x, sill + 0.224, z, 0.158, steel)
        hub(b, x, sill + 0.299, z, 0.15, honey)
      }
    } else if (key === 'alpine') {
      for (let j = 0; j < (side < 0 ? 5 : 3); j++) letters(b, x, sill + 0.02 + j * 0.084, z, 0.02 * j)
    } else if (side > 0 || key !== 'optics') article(b, key, x, sill + 0.012, z, side > 0 ? 1 : 2)
    else letters(b, x, sill + 0.017, z, 0.38)
  }
}
export function scattered(key, d) {
  const loose = shop('fragments')
  debris(loose, d)
  const bits = shop('packing')
  for (let i = 0; i < 15; i++)
    packing(bits, (sample(i, 9, 0) - 0.5) * 1.92, 0.046, d + 0.18 + 0.56 * sample(i, 8, 2), i)
  for (let i = 0; i < 4; i++) {
    const x = i * 0.28 - 0.68,
      z = d + (i % 2 ? 0.94 : 0.43)
    if (key === 'machinery') bolt(bits, x, 0.049, z)
    else if (key === 'optics') rim(bits, x, 0.021, z, 0.069, 0.015, honey)
    else bits.box([x, 0.014, z], [0.132, 0.012, 0.077], ivory, 'grip', 0.002, [0, i * 0.87, 0])
  }
  const pieces = [loose.finish(), bits.finish()]
  for (const [i, x, z] of [
    [0, -0.535, 0.45],
    [1, -0.026, 0.72],
    [2, 0.56, 0.42],
  ]) {
    const piece = shop('goods')
    article(piece, key, 0, 0, 0, i)
    const group = piece.finish()
    group.position.set(x, 0.012, d + z)
    group.rotation.y = [-0.89, 0.72, 1.74][i]
    if (i === 2 && (key === 'ridge' || key === 'valley')) {
      group.rotation.z = Math.PI / 2
      group.position.x += 0.12
      group.position.y = 0.092
    }
    pieces.push(group)
  }
  return pieces
}
